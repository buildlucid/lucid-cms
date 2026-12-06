import constants from "../../constants/constants.js";
import { copy } from "../../libs/i18n/index.js";
import {
	EmailChangeRequestsRepository,
	UsersRepository,
	UserTokensRepository,
} from "../../libs/repositories/index.js";
import type { ServiceFn } from "../../utils/services/types.js";
import { invalidateAuthCache } from "../auth/helpers/auth-cache.js";
import revokeUserTokens from "../auth/refresh-token/revoke-user-tokens.js";
import notifyDependants from "../document-references/notify-dependants.js";
import logSecurityAudit from "../security-audit/log-security-audit.js";
import getUserToken from "../user-tokens/get-single.js";
import removeSignInsSince from "./helpers/remove-sign-ins-since.js";
import supersedeEmailChanges from "./helpers/supersede-email-changes.js";

const revertEmailChange: ServiceFn<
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
		tokenType: constants.userTokens.emailChangeRevert,
	});
	if (tokenRes.error) return tokenRes;

	const requestRes = await EmailChangeRequests.selectByRevertTokenId({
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

	const canRevert =
		requestRes.data.status === constants.emailChangeRequestStatuses.pending ||
		requestRes.data.status === constants.emailChangeRequestStatuses.confirmed;
	if (!canRevert || requestRes.data.user_id !== tokenRes.data.user_id) {
		return {
			error: {
				type: "basic",
				status: 404,
				message: copy("server:core.tokens.not.found.message"),
			},
			data: undefined,
		};
	}

	const now = new Date().toISOString();

	if (requestRes.data.status === constants.emailChangeRequestStatuses.pending) {
		const updateRequestRes = await EmailChangeRequests.updateSingle({
			data: {
				status: constants.emailChangeRequestStatuses.canceled,
				canceled_at: now,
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

		const [consumeRevertTokenRes, revokeConfirmTokenRes] = await Promise.all([
			UserTokens.updateSingle({
				data: {
					consumed_at: now,
					revoked_at: now,
					revoke_reason: constants.userTokenRevokeReasons.emailChangeCanceled,
					expires_at: now,
				},
				where: [
					{ key: "id", operator: "=", value: requestRes.data.revert_token_id },
					{
						key: "token_type",
						operator: "=",
						value: constants.userTokens.emailChangeRevert,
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
			UserTokens.updateSingle({
				data: {
					revoked_at: now,
					revoke_reason: constants.userTokenRevokeReasons.emailChangeCanceled,
					expires_at: now,
				},
				where: [
					{ key: "id", operator: "=", value: requestRes.data.confirm_token_id },
					{
						key: "token_type",
						operator: "=",
						value: constants.userTokens.emailChangeConfirm,
					},
				],
				returning: ["id"],
			}),
		]);
		if (consumeRevertTokenRes.error) return consumeRevertTokenRes;
		if (revokeConfirmTokenRes.error) return revokeConfirmTokenRes;

		//* someone asked to change the email without the owner, so their session ends
		const revokeRes = await revokeUserTokens(context, {
			userId: requestRes.data.user_id,
			revokeReason: constants.refreshTokenRevokeReasons.emailChangeReverted,
		});
		if (revokeRes.error) return revokeRes;

		return {
			error: undefined,
			data: undefined,
		};
	}

	const userRes = await Users.selectSingle({
		select: ["email"],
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

	const [userWithOldEmailRes, reservedOldEmailRes] = await Promise.all([
		Users.selectSingle({
			select: ["id"],
			where: [
				{ key: "email", operator: "=", value: requestRes.data.old_email },
				{ key: "id", operator: "!=", value: requestRes.data.user_id },
			],
		}),
		EmailChangeRequests.selectReservedByEmail({
			email: requestRes.data.old_email,
			excludeUserId: requestRes.data.user_id,
		}),
	]);
	if (userWithOldEmailRes.error) return userWithOldEmailRes;
	if (reservedOldEmailRes.error) return reservedOldEmailRes;
	if (
		userWithOldEmailRes.data !== undefined ||
		reservedOldEmailRes.data !== undefined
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

	const updateRequestRes = await EmailChangeRequests.updateSingle({
		data: {
			status: constants.emailChangeRequestStatuses.reverted,
			reverted_at: now,
			updated_at: now,
		},
		where: [
			{ key: "id", operator: "=", value: requestRes.data.id },
			{
				key: "status",
				operator: "=",
				value: constants.emailChangeRequestStatuses.confirmed,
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

	//* the old address can undo even after later changes, which end with it
	const supersedeRes = await supersedeEmailChanges(context, {
		userId: requestRes.data.user_id,
		statuses: [
			constants.emailChangeRequestStatuses.pending,
			constants.emailChangeRequestStatuses.confirmed,
		],
		afterId: requestRes.data.id,
	});
	if (supersedeRes.error) return supersedeRes;

	const [updateUserRes, consumeTokenRes, auditRes, revokeRefreshTokensRes] =
		await Promise.all([
			Users.updateSingle({
				data: {
					email: requestRes.data.old_email,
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
					revoke_reason: constants.userTokenRevokeReasons.emailChangeReverted,
					expires_at: now,
				},
				where: [
					{ key: "id", operator: "=", value: requestRes.data.revert_token_id },
					{
						key: "token_type",
						operator: "=",
						value: constants.userTokens.emailChangeRevert,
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
				previousValue: userRes.data.email,
				newValue: requestRes.data.old_email,
			}),
			revokeUserTokens(context, {
				userId: requestRes.data.user_id,
				revokeReason: constants.refreshTokenRevokeReasons.emailChangeReverted,
			}),
		]);

	await invalidateAuthCache(context);

	if (updateUserRes.error) return updateUserRes;
	if (consumeTokenRes.error) return consumeTokenRes;
	if (auditRes.error) return auditRes;
	if (revokeRefreshTokensRes.error) return revokeRefreshTokensRes;

	//* whoever changed the email may have added a passkey or provider to get back in with
	const removeSignInsRes = await removeSignInsSince(context, {
		userId: requestRes.data.user_id,
		since: requestRes.data.created_at,
	});
	if (removeSignInsRes.error) return removeSignInsRes;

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

export default revertEmailChange;
