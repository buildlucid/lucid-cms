import formatter from "../../libs/formatters/index.js";
import { copy } from "../../libs/i18n/index.js";
import { UsersRepository } from "../../libs/repositories/index.js";
import type { LucidAuth } from "../../types/hono.js";
import type { ServiceFn } from "../../utils/services/types.js";
import { invalidateAuthCache } from "../auth/helpers/auth-cache.js";
import removeTarget from "../document-references/remove-target.js";
import checkUserAccess from "./checks/check-user-access.js";
import deleteOwnedMedia from "./helpers/delete-owned-media.js";

const deleteMultiplePermanently: ServiceFn<
	[
		{
			ids: number[];
			auth: Pick<LucidAuth, "id" | "superAdmin">;
		},
	],
	undefined
> = async (context, data) => {
	if (!data.ids || data.ids.length === 0) {
		return {
			error: undefined,
			data: undefined,
		};
	}

	if (data.ids.includes(data.auth.id)) {
		return {
			error: {
				type: "basic",
				message: copy("server:core.users.self.delete.denied"),
				status: 400,
			},
			data: undefined,
		};
	}

	const Users = new UsersRepository(context.db);

	const accessRes = await checkUserAccess(context, {
		auth: data.auth,
		ids: data.ids,
	});
	if (accessRes.error) return accessRes;

	const usersRes = await Users.selectMultiple({
		select: ["id", "is_deleted"],
		where: [
			{
				key: "id",
				operator: "in",
				value: data.ids,
			},
		],
		validation: {
			enabled: true,
		},
	});
	if (usersRes.error) return usersRes;

	const existing = new Set(usersRes.data.map((user) => user.id));
	const missing = data.ids.filter((id) => !existing.has(id));
	if (missing.length > 0) {
		return {
			error: {
				type: "basic",
				message: copy("server:core.user.not.found.message"),
				errors: {
					ids: {
						message: copy("server:core.documents.ids.not.found.partial", {
							data: {
								ids: usersRes.data.map((user) => user.id).join(", "),
							},
						}),
					},
				},
				status: 404,
			},
			data: undefined,
		};
	}

	const activeUserCountRes = await Users.count({
		where: [
			{
				key: "is_deleted",
				operator: "=",
				value: context.config.db.getDefault("boolean", "false"),
			},
		],
	});
	if (activeUserCountRes.error) return activeUserCountRes;

	const activeUserCount = formatter.parseCount(activeUserCountRes.data?.count);
	const activeTargetCount = usersRes.data.filter(
		(user) =>
			user.is_deleted === context.config.db.getDefault("boolean", "false"),
	).length;
	if (activeUserCount - activeTargetCount < 1) {
		return {
			error: {
				type: "basic",
				message: copy("server:core.users.last.user.delete.denied"),
				status: 400,
			},
			data: undefined,
		};
	}

	const ownedMediaRes = await deleteOwnedMedia(context, {
		userIds: data.ids,
		actorUserId: data.auth.id,
	});
	if (ownedMediaRes.error) return ownedMediaRes;

	const deleteUsersRes = await Users.deleteMultiple({
		where: [
			{
				key: "id",
				operator: "in",
				value: data.ids,
			},
		],
		returning: ["id"],
		validation: {
			enabled: true,
		},
	});
	if (deleteUsersRes.error) return deleteUsersRes;

	const references = await removeTarget(context, {
		resource: "users",
		table: "lucid_users",
		ids: data.ids,
		actor: { type: "user", userId: data.auth.id },
	});
	if (references.error) return references;

	await invalidateAuthCache(context);

	return {
		error: undefined,
		data: undefined,
	};
};

export default deleteMultiplePermanently;
