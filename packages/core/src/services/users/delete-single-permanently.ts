import formatter from "../../libs/formatters/index.js";
import { copy } from "../../libs/i18n/index.js";
import { UsersRepository } from "../../libs/repositories/index.js";
import type { LucidAuth } from "../../types/hono.js";
import type { ServiceFn } from "../../utils/services/types.js";
import { invalidateAuthCache } from "../auth/helpers/auth-cache.js";
import removeTarget from "../document-references/remove-target.js";
import checkNotLastUser from "./checks/check-not-last-user.js";
import checkUserAccess from "./checks/check-user-access.js";
import deleteOwnedMedia from "./helpers/delete-owned-media.js";

const deleteSinglePermanently: ServiceFn<
	[
		{
			userId: number;
			auth: Pick<LucidAuth, "id" | "superAdmin">;
		},
	],
	undefined
> = async (context, data) => {
	const Users = new UsersRepository(context.db);

	if (data.auth.id === data.userId) {
		return {
			error: {
				type: "basic",
				message: copy("server:core.users.self.delete.denied"),
				status: 400,
			},
			data: undefined,
		};
	}

	const accessRes = await checkUserAccess(context, {
		auth: data.auth,
		id: data.userId,
	});
	if (accessRes.error) return accessRes;

	const getUserRes = await Users.selectSingle({
		select: ["id", "is_deleted"],
		where: [
			{
				key: "id",
				operator: "=",
				value: data.userId,
			},
		],
		validation: {
			enabled: true,
			defaultError: {
				message: copy("server:core.user.not.found.message"),
				status: 404,
			},
		},
	});
	if (getUserRes.error) return getUserRes;

	if (!formatter.formatBoolean(getUserRes.data.is_deleted)) {
		const notLastUserRes = await checkNotLastUser(context);
		if (notLastUserRes.error) return notLastUserRes;
	}

	const ownedMediaRes = await deleteOwnedMedia(context, {
		userIds: [data.userId],
		actorUserId: data.auth.id,
	});
	if (ownedMediaRes.error) return ownedMediaRes;

	const deleteUserRes = await Users.deleteSingle({
		where: [
			{
				key: "id",
				operator: "=",
				value: data.userId,
			},
		],
		returning: ["id"],
		validation: {
			enabled: true,
			defaultError: {
				status: 500,
			},
		},
	});
	if (deleteUserRes.error) return deleteUserRes;

	const references = await removeTarget(context, {
		resource: "users",
		table: "lucid_users",
		ids: [data.userId],
		actor: { type: "user", userId: data.auth.id },
	});
	if (references.error) return references;

	await invalidateAuthCache(context);

	return {
		error: undefined,
		data: undefined,
	};
};

export default deleteSinglePermanently;
