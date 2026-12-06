import constants from "../../constants/constants.js";
import { copy } from "../../libs/i18n/index.js";
import {
	EmailChangeRequestsRepository,
	UsersRepository,
	UserTokensRepository,
} from "../../libs/repositories/index.js";
import type { ServiceFn } from "../../utils/services/types.js";
import { invalidateAuthCache } from "../auth/helpers/auth-cache.js";
import notifyDependants from "../document-references/notify-dependants.js";
import logSecurityAudit from "../security-audit/log-security-audit.js";
import getUserToken from "../user-tokens/get-single.js";

const confirmEmailChange: ServiceFn<
	[
		{
			token: string;
		},
	],
	undefined
> = async (context, data) => {
	const Users = new UsersRepository(context.db);
	const UserTokens = new UserTokensRepository(context.db);
	const EmailChangeRequests = new EmailChangeRequestsRepository(context.db);

	const tokenRes = await getUserToken(context, {
		token: data.token,
		tokenType: constants.userTokens.emailChangeConfirm,
	});
	if (tokenRes.error) return tokenRes;

	const requestRes = await EmailChangeRequests.selectByConfirmTokenId({
		tokenId: tokenRes.data.id,
		validation: {
			enabled: true,
			defaultError: {
				type: "basic",
				status: 404,
				message: copy("server:core.tokens.not.found.message"),
			},
		},
	});
	if (requestRes.error) return requestRes;

	if (
		requestRes.data.status !== constants.emailChangeRequestStatuses.pending ||
		requestRes.data.user_id !== tokenRes.data.user_id
	) {
		return {
			error: {
				type: "basic",
				status: 404,
				message: copy("server:core.tokens.not.found.message"),
			},
			data: undefined,
		};
	}

	const userRes = await Users.selectSingle({
		select: ["id", "email"],
		where: [{ key: "id", operator: "=", value: requestRes.data.user_id }],
		validation: {
			enabled: true,
			defaultError: {
				status: 404,
				message: copy("server:core.user.not.found.message"),
			},
		},
	});
	if (userRes.error) return userRes;

	if (userRes.data.email !== requestRes.data.old_email) {
		return {
			error: {
				type: "basic",
				status: 409,
				message: copy("server:core.email.change.request.stale.message"),
			},
			data: undefined,
		};
	}

	const [userWithEmailRes, reservedEmailRes] = await Promise.all([
		Users.selectSingle({
			select: ["id"],
			where: [
				{ key: "email", operator: "=", value: requestRes.data.new_email },
				{ key: "id", operator: "!=", value: requestRes.data.user_id },
			],
		}),
		EmailChangeRequests.selectReservedByEmail({
			email: requestRes.data.new_email,
			excludeUserId: requestRes.data.user_id,
		}),
	]);
	if (userWithEmailRes.error) return userWithEmailRes;
	if (reservedEmailRes.error) return reservedEmailRes;
	if (
		userWithEmailRes.data !== undefined ||
		reservedEmailRes.data !== undefined
	) {
		return {
			error: {
				type: "basic",
				status: 409,
				message: copy("server:core.email.change.email.unavailable.message"),
			},
			data: undefined,
		};
	}

	const now = new Date().toISOString();
	const updateRequestRes = await EmailChangeRequests.updateSingle({
		data: {
			status: constants.emailChangeRequestStatuses.confirmed,
			confirmed_at: now,
			updated_at: now,
		},
		where: [
			{ key: "id", operator: "=", value: requestRes.data.id },
			{
				key: "status",
				operator: "=",
				value: constants.emailChangeRequestStatuses.pending,
			},
			{ key: "expires_at", operator: ">", value: now },
		],
		returning: ["id"],
		validation: {
			enabled: true,
			defaultError: {
				type: "basic",
				status: 404,
				message: copy("server:core.tokens.not.found.message"),
			},
		},
	});
	if (updateRequestRes.error) return updateRequestRes;

	const [updateUserRes, consumeTokenRes, auditRes] = await Promise.all([
		Users.updateSingle({
			data: {
				email: requestRes.data.new_email,
				updated_at: now,
			},
			where: [{ key: "id", operator: "=", value: requestRes.data.user_id }],
			returning: ["id"],
			validation: {
				enabled: true,
				defaultError: {
					status: 400,
				},
			},
		}),
		UserTokens.updateSingle({
			data: {
				consumed_at: now,
				revoked_at: now,
				revoke_reason: constants.userTokenRevokeReasons.emailChangeConfirmed,
				expires_at: now,
			},
			where: [
				{ key: "id", operator: "=", value: tokenRes.data.id },
				{
					key: "token_type",
					operator: "=",
					value: constants.userTokens.emailChangeConfirm,
				},
				{ key: "revoked_at", operator: "is", value: null },
				{ key: "consumed_at", operator: "is", value: null },
			],
			returning: ["id"],
			validation: {
				enabled: true,
				defaultError: {
					type: "basic",
					status: 404,
					message: copy("server:core.tokens.not.found.message"),
				},
			},
		}),
		logSecurityAudit(context, {
			userId: requestRes.data.user_id,
			action: constants.securityAudit.actions.emailChange,
			performedBy: requestRes.data.user_id,
			previousValue: requestRes.data.old_email,
			newValue: requestRes.data.new_email,
		}),
	]);

	await invalidateAuthCache(context);

	if (updateUserRes.error) return updateUserRes;
	if (consumeTokenRes.error) return consumeTokenRes;
	if (auditRes.error) return auditRes;

	const references = await notifyDependants(context, {
		resource: "users",
		table: "lucid_users",
		ids: [requestRes.data.user_id],
		actor: { type: "user", userId: requestRes.data.user_id },
	});
	if (references.error) return references;

	return {
		error: undefined,
		data: undefined,
	};
};

export default confirmEmailChange;
