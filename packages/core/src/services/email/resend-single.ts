import isEmailSimulated from "../../libs/email/is-simulated.js";
import { getEmailResendState } from "../../libs/email/storage/index.js";
import { copy } from "../../libs/i18n/index.js";
import { enqueueJob } from "../../libs/jobs/enqueue.js";
import {
	EmailRecipientsRepository,
	EmailTransactionsRepository,
	EmailsRepository,
} from "../../libs/repositories/index.js";
import type { LucidActor } from "../../types/hono.js";
import type { ServiceFn } from "../../utils/services/types.js";
import { sendEmailJob } from "./jobs/send-email.js";

/** Resends a stored email, including system emails only for super admins. */
const resendSingle: ServiceFn<
	[
		{
			id: number;
			authUser: LucidActor;
		},
	],
	{
		jobId: string;
	}
> = async (context, data) => {
	const Emails = new EmailsRepository(context.db);
	const EmailTransactions = new EmailTransactionsRepository(context.db);
	const EmailRecipients = new EmailRecipientsRepository(context.db);

	const emailRes = await Emails.selectSingleById({
		id: data.id,
		includeSystem: data.authUser.superAdmin,
		validation: {
			enabled: true,
			defaultError: {
				message: copy("server:core.email.not.found.message"),
				status: 404,
			},
		},
	});
	if (emailRes.error) return emailRes;

	const resend = getEmailResendState({
		createdAt: emailRes.data.created_at,
		storage: emailRes.data.storage_strategy,
		resendWindowDays: context.config.email.resendWindowDays,
	});
	if (resend.error) return resend;

	if (!resend.data.enabled) {
		return {
			error: {
				message: copy("server:core.email.resend.not.available"),
				status: 400,
			},
			data: undefined,
		};
	}

	//* Lock the email before touching sends, matching the delivery-event lock order.
	const lockRes = await Emails.lockForUpdate({ id: emailRes.data.id });
	if (lockRes.error) return lockRes;

	const [updateEmailRes, recipientsRes, transactionRes] = await Promise.all([
		Emails.updateSingle({
			where: [
				{
					key: "id",
					operator: "=",
					value: emailRes.data.id,
				},
			],
			data: {
				current_status: "scheduled",
				updated_at: new Date().toISOString(),
			},
		}),
		EmailRecipients.updateMultiple({
			where: [{ key: "email_id", operator: "=", value: emailRes.data.id }],
			data: {
				delivery_status: "scheduled",
				message: null,
				last_event_at: null,
				updated_at: new Date().toISOString(),
			},
		}),
		EmailTransactions.createSingle({
			data: {
				email_id: emailRes.data.id,
				delivery_status: "scheduled",
				message: null,
				strategy_identifier: context.email.key,
				strategy_data: null,
				simulate: isEmailSimulated(context),
				external_message_id: null,
			},
			validation: {
				enabled: true,
			},
			returning: ["id"],
		}),
	]);
	if (transactionRes.error) return transactionRes;
	if (updateEmailRes.error) return updateEmailRes;
	if (recipientsRes.error) return recipientsRes;

	const queueRes = await enqueueJob(context, {
		job: sendEmailJob,
		payload: {
			emailId: emailRes.data.id,
			transactionId: transactionRes.data.id ?? 0,
		},
	});
	if (queueRes.error) {
		await Promise.all([
			EmailRecipients.updateMultiple({
				where: [{ key: "email_id", operator: "=", value: emailRes.data.id }],
				data: {
					delivery_status: "failed",
					updated_at: new Date().toISOString(),
				},
			}),
			Emails.updateSingle({
				where: [
					{
						key: "id",
						operator: "=",
						value: emailRes.data.id,
					},
				],
				data: {
					current_status: "failed",
					updated_at: new Date().toISOString(),
				},
			}),
			EmailTransactions.updateSingle({
				where: [
					{
						key: "id",
						operator: "=",
						value: transactionRes.data.id,
					},
				],
				data: {
					delivery_status: "failed",
					message: context.translate.english(queueRes.error.message) ?? null,
					updated_at: new Date().toISOString(),
				},
			}),
		]);
		return queueRes;
	}

	return {
		error: undefined,
		data: {
			jobId: queueRes.data.jobId,
		},
	};
};

export default resendSingle;
