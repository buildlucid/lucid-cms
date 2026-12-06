import constants from "../../constants/constants.js";
import { copy } from "../../libs/i18n/index.js";
import { UsersRepository } from "../../libs/repositories/index.js";
import type { LucidAuth } from "../../types/hono.js";
import { normalizeEmailInput } from "../../utils/helpers/normalize-input.js";
import type { ServiceFn } from "../../utils/services/types.js";
import withTransaction from "../../utils/services/with-transaction.js";
import checkRecentAuthentication from "../auth/checks/check-recent-authentication.js";
import { invalidateAuthCache } from "../auth/helpers/auth-cache.js";
import revokeUserTokens from "../auth/refresh-token/revoke-user-tokens.js";
import notifyDependants from "../document-references/notify-dependants.js";
import logSecurityAudit from "../security-audit/log-security-audit.js";
import checkUpdatePassword from "./checks/check-update-password.js";
import requestEmailChange from "./request-email-change.js";

/**
 * Run without an outer transaction so wrong passwords stay counted. Account changes commit
 * together.
 */
const updateMe: ServiceFn<
	[
		{
			auth: LucidAuth;
			firstName?: string;
			lastName?: string;
			username?: string;
			email?: string;
			currentPassword?: string;
			newPassword?: string;
			passwordConfirmation?: string;
		},
	],
	{
		/** The password changed, which logs out every session, so the caller renews its own. */
		passwordChanged: boolean;
	}
> = async (context, data) => {
	if (data.newPassword && context.config.auth.password.enabled === false) {
		return {
			error: {
				type: "basic",
				status: 400,
				message: copy(
					"server:core.auth.password.authentication.disabled.message",
				),
			},
			data: undefined,
		};
	}

	const Users = new UsersRepository(context.db);
	const normalizedEmail =
		data.email !== undefined ? normalizeEmailInput(data.email) : undefined;

	const getUserRes = await Users.selectSingle({
		select: ["password", "first_name", "secret", "email"],
		where: [
			{
				key: "id",
				operator: "=",
				value: data.auth.id,
			},
		],
		validation: {
			enabled: true,
			defaultError: {
				message: copy("server:core.account.not.found.message"),
				status: 404,
			},
		},
	});
	if (getUserRes.error) return getUserRes;

	const emailChanged =
		normalizedEmail !== undefined && normalizedEmail !== getUserRes.data.email;

	//* the new address can reset the password, so it needs a recent login
	if (emailChanged) {
		const recentRes = checkRecentAuthentication(data.auth);
		if (recentRes.error) return recentRes;
	}

	const [userWithUsername, updatePassword] = await Promise.all([
		data.username !== undefined
			? Users.selectSingle({
					select: ["id"],
					where: [
						{
							key: "username",
							operator: "=",
							value: data.username,
						},
						{
							key: "id",
							operator: "!=",
							value: data.auth.id,
						},
					],
				})
			: undefined,
		checkUpdatePassword(context, {
			userId: data.auth.id,
			encryptedSecret: getUserRes.data.secret,
			password: getUserRes.data.password,
			currentPassword: data.currentPassword,
			newPassword: data.newPassword,
			passwordConfirmation: data.passwordConfirmation,
			encryptionKey: context.config.secrets.encryption,
		}),
	]);
	if (userWithUsername?.error) return userWithUsername;
	if (updatePassword.error) return updatePassword;

	if (data.username !== undefined && userWithUsername?.data !== undefined) {
		return {
			error: {
				type: "basic",
				status: 400,
				errors: {
					username: {
						code: "invalid",
						message: copy("server:core.users.username.duplicate"),
					},
				},
			},
			data: undefined,
		};
	}

	return withTransaction(context, async (context) => {
		const Users = new UsersRepository(context.db);

		const [updateMeRes, updatePasswordAuditRes] = await Promise.all([
			Users.updateSingle({
				data: {
					first_name: data.firstName,
					last_name: data.lastName,
					username: data.username,
					updated_at: new Date().toISOString(),
					password: updatePassword.data.newPassword,
					secret: updatePassword.data.encryptSecret,
					triggered_password_reset: updatePassword.data.triggerPasswordReset,
				},
				where: [
					{
						key: "id",
						operator: "=",
						value: data.auth.id,
					},
				],
				returning: ["id", "first_name", "last_name", "email"],
				validation: {
					enabled: true,
					defaultError: {
						message: copy("server:core.routes.user.me.update.error.message"),
						status: 400,
					},
				},
			}),
			updatePassword.data.newPassword !== undefined
				? logSecurityAudit(context, {
						userId: data.auth.id,
						action: constants.securityAudit.actions.passwordChange,
						performedBy: data.auth.id,
						previousValue: constants.securityAudit.redactedValue,
						newValue: constants.securityAudit.redactedValue,
					})
				: undefined,
		]);

		await invalidateAuthCache(context);

		if (updateMeRes.error) return updateMeRes;
		if (updatePasswordAuditRes?.error) return updatePasswordAuditRes;

		const passwordChanged = updatePassword.data.newPassword !== undefined;
		if (passwordChanged) {
			const revokeRes = await revokeUserTokens(context, {
				userId: data.auth.id,
				revokeReason: constants.refreshTokenRevokeReasons.passwordChanged,
			});
			if (revokeRes.error) return revokeRes;
		}

		const references = await notifyDependants(context, {
			resource: "users",
			table: "lucid_users",
			ids: [data.auth.id],
			actor: { type: "user", userId: data.auth.id },
		});
		if (references.error) return references;

		if (emailChanged) {
			const requestEmailChangeRes = await requestEmailChange(context, {
				auth: data.auth,
				oldEmail: getUserRes.data.email,
				newEmail: normalizedEmail as string,
				firstName: updateMeRes.data.first_name,
				lastName: updateMeRes.data.last_name,
			});
			if (requestEmailChangeRes.error) return requestEmailChangeRes;
		}

		return {
			error: undefined,
			data: {
				passwordChanged,
			},
		};
	});
};

export default updateMe;
