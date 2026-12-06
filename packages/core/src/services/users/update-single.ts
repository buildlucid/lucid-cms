import constants from "../../constants/constants.js";
import type { BuiltInEmailTemplates } from "../../libs/email/types.js";
import formatter from "../../libs/formatters/index.js";
import { copy } from "../../libs/i18n/index.js";
import {
	EmailChangeRequestsRepository,
	UsersRepository,
} from "../../libs/repositories/index.js";
import type { LucidAuth } from "../../types/hono.js";
import generateSecret from "../../utils/helpers/generate-secret.js";
import hashSecret from "../../utils/helpers/hash-secret.js";
import { formatEmailSubject } from "../../utils/helpers/index.js";
import { normalizeEmailInput } from "../../utils/helpers/normalize-input.js";
import type { ServiceFn } from "../../utils/services/types.js";
import { invalidateAuthCache } from "../auth/helpers/auth-cache.js";
import revokeUserTokens from "../auth/refresh-token/revoke-user-tokens.js";
import notifyDependants from "../document-references/notify-dependants.js";
import sendEmail from "../email/send-email.js";
import checkRolesHeld from "../roles/checks/check-roles-held.js";
import logSecurityAudit from "../security-audit/log-security-audit.js";
import prepareUpdateSingleAuditLogs from "./helpers/prepare-update-single-audit-logs.js";
import updateMultipleRoles from "./update-multiple-roles.js";

const updateSingle: ServiceFn<
	[
		{
			userId: number;
			firstName?: string;
			lastName?: string;
			username?: string;
			email?: string;
			password?: string;
			roleIds?: number[];
			superAdmin?: boolean;
			triggerPasswordReset?: boolean;
			isDeleted?: boolean;
			isLocked?: boolean;
			auth: Pick<LucidAuth, "id" | "superAdmin" | "permissions">;
		},
	],
	number
> = async (context, data) => {
	const Users = new UsersRepository(context.db);
	const EmailChangeRequests = new EmailChangeRequestsRepository(context.db);
	const normalizedEmail =
		data.email !== undefined ? normalizeEmailInput(data.email) : undefined;

	if (data.auth.id === data.userId) {
		return {
			error: {
				type: "basic",
				message: copy("server:core.users.self.update.denied"),
				status: 400,
			},
			data: undefined,
		};
	}

	//* A forced change requires password sign-in and an existing or newly assigned password.
	if (
		data.triggerPasswordReset === true &&
		context.config.auth.password.enabled === false
	) {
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

	const userRes = await Users.selectSinglePreset({
		where: [
			{
				key: "id",
				operator: "=",
				value: data.userId,
			},
			{
				key: "is_deleted",
				operator: "=",
				value: context.config.db.getDefault("boolean", "false"),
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
	if (userRes.error) return userRes;

	if (
		formatter.formatBoolean(userRes.data.super_admin) &&
		!data.auth.superAdmin
	) {
		return {
			error: {
				type: "forbidden",
				message: copy("server:core.users.super.admin.denied"),
				status: 403,
			},
			data: undefined,
		};
	}

	//* only roles being given or removed need the actor to hold their permissions
	if (data.roleIds !== undefined) {
		const nextRoleIds = data.roleIds;
		const currentRoleIds = (userRes.data.roles ?? []).map((role) => role.id);
		const rolesHeldRes = await checkRolesHeld(context, {
			auth: data.auth,
			roleIds: [
				...nextRoleIds.filter((id) => !currentRoleIds.includes(id)),
				...currentRoleIds.filter((id) => !nextRoleIds.includes(id)),
			],
		});
		if (rolesHeldRes.error) return rolesHeldRes;
	}

	const [emailExists, reservedEmail, usernameExists] = await Promise.all([
		normalizedEmail !== undefined && normalizedEmail !== userRes.data.email
			? Users.selectSingle({
					select: ["email"],
					where: [
						{
							key: "email",
							operator: "=",
							value: normalizedEmail,
						},
						{
							key: "id",
							operator: "!=",
							value: data.userId,
						},
					],
				})
			: undefined,
		normalizedEmail !== undefined && normalizedEmail !== userRes.data.email
			? EmailChangeRequests.selectReservedByEmail({
					email: normalizedEmail,
				})
			: undefined,
		data.username
			? Users.selectSingle({
					select: ["username"],
					where: [
						{
							key: "username",
							operator: "=",
							value: data.username,
						},
					],
				})
			: undefined,
	]);
	if (emailExists?.error) return emailExists;
	if (reservedEmail?.error) return reservedEmail;
	if (usernameExists?.error) return usernameExists;

	if (
		normalizedEmail !== undefined &&
		normalizedEmail !== userRes.data.email &&
		(emailExists?.data !== undefined || reservedEmail?.data !== undefined)
	) {
		return {
			error: {
				type: "basic",
				status: 400,
				errors: {
					email: {
						code: "invalid",
						message: copy("server:core.users.email.duplicate"),
					},
				},
			},
			data: undefined,
		};
	}
	if (data.username !== undefined && usernameExists?.data !== undefined) {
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

	if (
		data.triggerPasswordReset === true &&
		!userRes.data.password &&
		!data.password
	) {
		return {
			error: {
				type: "basic",
				status: 400,
				message: copy("server:core.users.password.reset.no.password"),
			},
			data: undefined,
		};
	}

	let hashedPassword: string | undefined;
	let encryptSecret: string | undefined;
	if (data.password) {
		const genSecret = generateSecret(context.config.secrets.encryption);
		hashedPassword = await hashSecret(data.password, genSecret.secret);
		encryptSecret = genSecret.encryptSecret;
	}

	const auditLogsRes = await prepareUpdateSingleAuditLogs(context, {
		userId: data.userId,
		performedBy: data.auth.id,
		currentUser: {
			email: userRes.data.email,
			superAdmin: userRes.data.super_admin,
			roles:
				userRes.data.roles?.map((role) => ({
					id: role.id,
					name: role.name,
				})) ?? [],
		},
		normalizedEmail,
		passwordChanged: hashedPassword !== undefined,
		roleIds: data.roleIds,
		superAdmin: data.superAdmin,
		canUpdateSuperAdmin: data.auth.superAdmin,
	});
	if (auditLogsRes.error) return auditLogsRes;

	const [updateUserRes, updateRolesRes] = await Promise.all([
		Users.updateSingle({
			data: {
				first_name: data.firstName,
				last_name: data.lastName,
				username: data.username,
				email: normalizedEmail,
				password: hashedPassword,
				secret: encryptSecret,
				super_admin: data.auth.superAdmin ? data.superAdmin : undefined,
				updated_at: new Date().toISOString(),
				triggered_password_reset: data.triggerPasswordReset,
				is_deleted: data.isDeleted,
				is_locked: data.isLocked,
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
		}),
		updateMultipleRoles(context, {
			userId: data.userId,
			roleIds: data.roleIds,
		}),
	]);
	await invalidateAuthCache(context);

	if (updateRolesRes.error) return updateRolesRes;
	if (updateUserRes.error) return updateUserRes;

	//* a locked or deleted user's sessions end, so unlocking or restoring them doesn't bring the sessions back
	if (data.isLocked === true || data.isDeleted === true) {
		const sessionsRes = await revokeUserTokens(context, {
			userId: data.userId,
			revokeReason: data.isDeleted
				? constants.refreshTokenRevokeReasons.userDeleted
				: constants.refreshTokenRevokeReasons.userLocked,
		});
		if (sessionsRes.error) return sessionsRes;
	}

	const references = await notifyDependants(context, {
		resource: "users",
		table: "lucid_users",
		ids: [data.userId],
		actor: { type: "user", userId: data.auth.id },
	});
	if (references.error) return references;

	const auditResults = await Promise.all(
		auditLogsRes.data.logs.map((auditLog) =>
			logSecurityAudit(context, auditLog),
		),
	);
	for (const auditRes of auditResults) {
		if (auditRes.error) return auditRes;
	}

	if (auditLogsRes.data.emailChange) {
		const sendEmailRes = await sendEmail(context, {
			template: constants.email.templates.emailChanged.key,
			type: "internal",
			to: auditLogsRes.data.emailChange.newValue,
			subject: (emailData) =>
				formatEmailSubject(
					context.translate("server:core.email.update.success.subject"),
					emailData.context.brand.name,
				),
			data: {
				firstName: data.firstName || userRes.data.first_name,
			} satisfies BuiltInEmailTemplates["email-changed"],
		});
		if (sendEmailRes.error) return sendEmailRes;
	}

	return {
		error: undefined,
		data: userRes.data.id,
	};
};

export default updateSingle;
