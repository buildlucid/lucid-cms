import z from "zod";
import defineJob from "../../../libs/jobs/define-job.js";
import type { JobService } from "../../../libs/jobs/types.js";
import systemActor from "../../../libs/permission/system-actor.js";
import { UsersRepository } from "../../../libs/repositories/index.js";
import { LucidError } from "../../../utils/errors/index.js";
import { invalidateAuthCache } from "../../auth/helpers/auth-cache.js";
import removeTarget from "../../document-references/remove-target.js";
import checkUserAccess from "../checks/check-user-access.js";
import deleteOwnedMedia from "../helpers/delete-owned-media.js";

const input = z.object({ id: z.number().int().positive() });

/**
 * Permanently deletes a user left in the bin past its retention, with their personal media. Checks
 * again under the user's lock, as they may have been restored, binned again or deleted since the
 * job was queued.
 */
const deleteUser: JobService<z.infer<typeof input>> = async ({
	context,
	input,
}) => {
	const User = new UsersRepository(context.db);

	const lockRes = await User.lockForUpdate({ id: input.id });
	if (lockRes.error) return lockRes;

	const expiredRes = await User.selectSingle({
		select: ["id"],
		where: [
			{ key: "id", operator: "=", value: input.id },
			{
				key: "is_deleted",
				operator: "=",
				value: context.config.db.getDefault("boolean", "true"),
			},
			{
				key: "deleted_at",
				operator: "<",
				value: new Date(
					Date.now() -
						context.config.retention.deletedUsers * 24 * 60 * 60 * 1000,
				).toISOString(),
			},
		],
	});
	if (expiredRes.error) return expiredRes;
	if (!expiredRes.data) return { error: undefined, data: undefined };

	const accessRes = await checkUserAccess(context, {
		auth: systemActor,
		id: input.id,
	});
	if (accessRes.error) return accessRes;

	const ownedMediaRes = await deleteOwnedMedia(context, {
		userIds: [input.id],
		actorUserId: null,
	});
	if (ownedMediaRes.error) return ownedMediaRes;

	const deleteRes = await User.deleteSingle({
		where: [
			{
				key: "id",
				operator: "=",
				value: input.id,
			},
		],
	});
	if (deleteRes.error) return deleteRes;

	const removedReferences = await removeTarget(context, {
		resource: "users",
		table: "lucid_users",
		ids: [input.id],
		actor: { type: "system" },
	});
	if (removedReferences.error) return removedReferences;

	await invalidateAuthCache(context);

	return {
		error: undefined,
		data: undefined,
	};
};

export const deleteUserJob = defineJob({
	key: "core:delete-user",
	version: 1,
	input,
	//* holds the user's lock until the delete commits, so a restore waits for it or is seen by it
	transaction: true,
	handler: async (args) => {
		const result = await deleteUser(args);
		if (result.error) throw new LucidError(result.error);
	},
	describe: ({ input: { id } }) => ({ userId: id }),
});
