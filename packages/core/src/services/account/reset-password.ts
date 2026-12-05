import constants from "../../constants/constants.js";
import type { BuiltInEmailTemplates } from "../../libs/email/types.js";
import { copy } from "../../libs/i18n/index.js";
import {
	UsersRepository,
	UserTokensRepository,
} from "../../libs/repositories/index.js";
import hashSecret from "../../utils/helpers/hash-secret.js";
import {
	formatEmailSubject,
	generateSecret,
} from "../../utils/helpers/index.js";
import type { ServiceFn } from "../../utils/services/types.js";
import checkPasswordRules from "../auth/checks/check-password-rules.js";
import revokeUserTokens from "../auth/refresh-token/revoke-user-tokens.js";
import sendEmail from "../email/send-email.js";
import logSecurityAudit from "../security-audit/log-security-audit.js";
import getUserToken from "../user-tokens/get-single.js";

const resetPassword: ServiceFn<
	[
		{
			token: string;
			password: string;
		},
	],
	undefined
> = async (context, data) => {
	if (context.config.auth.password.enabled === false) {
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

	const passwordRulesRes = await checkPasswordRules(context, {
		password: data.password,
		field: "password",
	});
	if (passwordRulesRes.error) return passwordRulesRes;

	const UserTokens = new UserTokensRepository(context.db);
	const Users = new UsersRepository(context.db);

	const tokenRes = await getUserToken(context, {
		token: data.token,
		tokenType: constants.userTokens.passwordReset,
	});
	if (tokenRes.error) return tokenRes;

	if (tokenRes.data.user_id === null) {
		return {
			error: {
				type: "basic",
				message: copy("server:core.tokens.not.found.message"),
				status: 404,
			},
			data: undefined,
		};
	}

	const userRes = await Users.selectSingle({
		select: ["id"],
		where: [
			{
				key: "id",
				operator: "=",
				value: tokenRes.data.user_id,
			},
		],
		validation: {
			enabled: true,
			defaultError: {
				status: 404,
				message: copy("server:core.user.not.found.message"),
			},
		},
	});
	if (userRes.error) return userRes;

	const now = new Date().toISOString();
	const consumeTokenRes = await UserTokens.updateSingle({
		data: {
			consumed_at: now,
			revoked_at: now,
			revoke_reason: constants.userTokenRevokeReasons.passwordResetUsed,
			expiry_date: now,
		},
		where: [
			{
				key: "id",
				operator: "=",
				value: tokenRes.data.id,
			},
			{
				key: "token_type",
				operator: "=",
				value: constants.userTokens.passwordReset,
			},
			{
				key: "expiry_date",
				operator: ">",
				value: now,
			},
			{
				key: "revoked_at",
				operator: "is",
				value: null,
			},
			{
				key: "consumed_at",
				operator: "is",
				value: null,
			},
		],
		returning: ["id"],
	});
	if (consumeTokenRes.error) return consumeTokenRes;
	if (!consumeTokenRes.data) {
		return {
			error: {
				type: "basic",
				message: copy("server:core.tokens.not.found.message"),
				status: 404,
			},
			data: undefined,
		};
	}

	//* other reset links stop working once one is used
	const revokeLinksRes = await UserTokens.updateMultiple({
		data: {
			revoked_at: now,
			revoke_reason: constants.userTokenRevokeReasons.passwordResetSuperseded,
			expiry_date: now,
		},
		where: [
			{
				key: "user_id",
				operator: "=",
				value: tokenRes.data.user_id,
			},
			{
				key: "token_type",
				operator: "=",
				value: constants.userTokens.passwordReset,
			},
			{
				key: "revoked_at",
				operator: "is",
				value: null,
			},
		],
	});
	if (revokeLinksRes.error) return revokeLinksRes;

	const { secret, encryptSecret } = generateSecret(
		context.config.secrets.encryption,
	);

	const hashedPassword = await hashSecret(data.password, secret);

	const [updatedUserRes, auditRes] = await Promise.all([
		Users.updateSingle({
			data: {
				password: hashedPassword,
				secret: encryptSecret,
				//* A reset also clears a pending password-change requirement.
				triggered_password_reset: false,
				updated_at: new Date().toISOString(),
			},
			where: [
				{
					key: "id",
					operator: "=",
					value: tokenRes.data.user_id,
				},
			],
			returning: ["id", "first_name", "last_name", "email"],
			validation: {
				enabled: true,
				defaultError: {
					status: 400,
				},
			},
		}),
		logSecurityAudit(context, {
			userId: tokenRes.data.user_id,
			action: constants.securityAudit.actions.passwordChange,
			performedBy: tokenRes.data.user_id,
			previousValue: constants.securityAudit.redactedValue,
			newValue: constants.securityAudit.redactedValue,
		}),
	]);
	if (updatedUserRes.error) return updatedUserRes;
	if (auditRes.error) return auditRes;

	const sessionsRes = await revokeUserTokens(context, {
		userId: tokenRes.data.user_id,
		revokeReason: constants.refreshTokenRevokeReasons.passwordReset,
	});
	if (sessionsRes.error) return sessionsRes;

	const sendEmailRes = await sendEmail(context, {
		template: constants.email.templates.passwordResetSuccess.key,
		type: "internal",
		to: updatedUserRes.data.email,
		subject: (emailData) =>
			formatEmailSubject(
				context.translate("server:core.auth.password.reset.success.subject"),
				emailData.context.brand.name,
			),
		data: {
			firstName: updatedUserRes.data.first_name,
			lastName: updatedUserRes.data.last_name,
		} satisfies BuiltInEmailTemplates["password-reset-success"],
	});
	if (sendEmailRes.error) return sendEmailRes;

	return {
		error: undefined,
		data: undefined,
	};
};

export default resetPassword;
