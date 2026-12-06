import constants from "../../constants/constants.js";
import { copy } from "../../libs/i18n/index.js";
import { UsersRepository } from "../../libs/repositories/index.js";
import type { LucidAuth } from "../../types/hono.js";
import type { ServiceFn } from "../../utils/services/types.js";
import { invalidateAuthCache } from "../auth/helpers/auth-cache.js";
import revokeUserTokens from "../auth/refresh-token/revoke-user-tokens.js";
import notifyDependants from "../document-references/notify-dependants.js";
import checkNotLastUser from "./checks/check-not-last-user.js";
import checkUserAccess from "./checks/check-user-access.js";

const deleteSingle: ServiceFn<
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

	const notLastUserRes = await checkNotLastUser(context);
	if (notLastUserRes.error) return notLastUserRes;

	const deleteUserRes = await Users.updateSingle({
		data: {
			is_deleted: true,
			deleted_at: new Date().toISOString(),
			deleted_by: data.auth.id,
		},
		where: [
			{
				key: "id",
				operator: "=",
				value: data.userId,
			},
		],
		returning: ["id", "first_name", "last_name", "email"],
		validation: {
			enabled: true,
			defaultError: {
				status: 500,
			},
		},
	});
	if (deleteUserRes.error) return deleteUserRes;

	//* restoring the user later doesn't bring their sessions back
	const sessionsRes = await revokeUserTokens(context, {
		userId: data.userId,
		revokeReason: constants.refreshTokenRevokeReasons.userDeleted,
	});
	if (sessionsRes.error) return sessionsRes;

	const references = await notifyDependants(context, {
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

export default deleteSingle;
