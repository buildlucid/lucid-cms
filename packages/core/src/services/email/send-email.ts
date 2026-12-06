import constants from "../../constants/constants.js";
import { normalizeEmailAttachments } from "../../libs/email/attachments.js";
import isEmailSimulated from "../../libs/email/is-simulated.js";
import { normalizeEmailRecipients } from "../../libs/email/recipients.js";
import {
	createStoredEmailData,
	type EmailStorageConfig,
	normalizeEmailStorageConfig,
	resolveEmailData,
} from "../../libs/email/storage/index.js";
import type {
	EmailAttachment,
	EmailHeaders,
	EmailPriority,
	EmailRecipient,
	EmailSubject,
} from "../../libs/email/types.js";
import { emailsFormatter } from "../../libs/formatters/index.js";
import { enqueueJob } from "../../libs/jobs/enqueue.js";
import {
	EmailAttachmentsRepository,
	EmailRecipientsRepository,
	EmailsRepository,
	EmailTransactionsRepository,
} from "../../libs/repositories/index.js";
import type { Email } from "../../types/response.js";
import {
	getBaseUrl,
	getEmailFrom,
	resolveEmailBrandName,
} from "../../utils/helpers/index.js";
import type { ServiceFn } from "../../utils/services/types.js";
import mergeEmailContextData from "./helpers/merge-email-context-data.js";
import { sendEmailJob } from "./jobs/send-email.js";

const sendEmail: ServiceFn<
	[
		{
			type: "internal" | "external";
			to: EmailRecipient | EmailRecipient[];
			subject: EmailSubject;
			template: string;
			cc?: EmailRecipient | EmailRecipient[];
			bcc?: EmailRecipient | EmailRecipient[];
			replyTo?: EmailRecipient | EmailRecipient[];
			priority?: EmailPriority;
			headers?: EmailHeaders;
			attachments?: EmailAttachment[];
			data: Record<string, unknown>;
			storage?: EmailStorageConfig;
			isSystem?: boolean;
			from?: {
				email?: string;
				name?: string;
			};
		},
	],
	{
		jobId: string;
		email: Email;
	}
> = async (context, data) => {
	const Emails = new EmailsRepository(context.db);
	const EmailTransactions = new EmailTransactionsRepository(context.db);
	const EmailAttachments = new EmailAttachmentsRepository(context.db);
	const EmailRecipients = new EmailRecipientsRepository(context.db);

	const baseUrl = getBaseUrl(context);
	const emailFrom = getEmailFrom(context.config, baseUrl);
	const fromAddress = data.from?.email ?? emailFrom.email;
	const fromName = data.from?.name ?? emailFrom.name;
	const brandName = resolveEmailBrandName({
		config: context.config,
	});
	const emailData = mergeEmailContextData({
		data: data.data,
		context: {
			brand: {
				name: brandName ?? "",
				logoPath: constants.email.assets.logo,
				logoDarkPath: constants.email.assets.logoDark,
			},
			host: baseUrl,
		},
	});
	const subject =
		typeof data.subject === "function" ? data.subject(emailData) : data.subject;

	const attachmentsRes = normalizeEmailAttachments(data.attachments);
	if (attachmentsRes.error) return attachmentsRes;

	const toRes = normalizeEmailRecipients(data.to);
	if (toRes.error) return toRes;
	const ccRes = normalizeEmailRecipients(data.cc, { optional: true });
	if (ccRes.error) return ccRes;
	const bccRes = normalizeEmailRecipients(data.bcc, { optional: true });
	if (bccRes.error) return bccRes;
	const replyToRes = normalizeEmailRecipients(data.replyTo, {
		optional: true,
	});
	if (replyToRes.error) return replyToRes;

	const storageStrategyRes = normalizeEmailStorageConfig(data.storage);
	if (storageStrategyRes.error) return storageStrategyRes;

	const storedDataRes = createStoredEmailData({
		data: emailData,
		storage: storageStrategyRes.data,
		encryptionKey: context.config.secrets.encryption,
	});
	if (storedDataRes.error) return storedDataRes;

	const newEmailRes = await Emails.createSingle({
		data: {
			from_address: fromAddress,
			from_name: fromName,
			subject,
			template: data.template,
			priority: data.priority ?? "normal",
			headers: data.headers ?? null,
			reply_to: replyToRes.data.length > 0 ? replyToRes.data : null,
			data: storedDataRes.data,
			storage_strategy: storageStrategyRes.data,
			type: data.type,
			is_system: data.isSystem ?? false,
			current_status: "scheduled",
			attempt_count: 0,
			last_attempted_at: undefined,
		},
		returnAll: true,
		validation: {
			enabled: true,
			defaultError: {
				status: 500,
			},
		},
	});
	if (newEmailRes.error) return newEmailRes;

	const recipientsRes = await EmailRecipients.createMultiple({
		data: [
			...toRes.data.map((recipient) => ({ kind: "to" as const, ...recipient })),
			...ccRes.data.map((recipient) => ({ kind: "cc" as const, ...recipient })),
			...bccRes.data.map((recipient) => ({
				kind: "bcc" as const,
				...recipient,
			})),
		].map((recipient) => ({
			email_id: newEmailRes.data.id,
			kind: recipient.kind,
			address: recipient.email,
			name: recipient.name ?? null,
			delivery_status: "scheduled",
			message: null,
		})),
		returnAll: true,
		validation: {
			enabled: true,
			defaultError: {
				status: 500,
			},
		},
	});
	if (recipientsRes.error) return recipientsRes;

	if (attachmentsRes.data.length > 0) {
		const attachmentsCreateRes = await EmailAttachments.createMultiple({
			data: attachmentsRes.data.map((attachment, index) => ({
				email_id: newEmailRes.data.id,
				type: attachment.type,
				url: attachment.url,
				filename: attachment.filename,
				content_type: attachment.contentType ?? null,
				disposition: attachment.disposition ?? "attachment",
				content_id: attachment.contentId ?? null,
				order: index,
			})),
			returning: ["id"],
			validation: {
				enabled: true,
				defaultError: {
					status: 500,
				},
			},
		});
		if (attachmentsCreateRes.error) return attachmentsCreateRes;
	}

	const initialTransactionRes = await EmailTransactions.createSingle({
		data: {
			email_id: newEmailRes.data.id,
			delivery_status: "scheduled",
			message: null,
			adapter_key: context.email.key,
			adapter_data: null,
			simulate: isEmailSimulated(context),
			external_message_id: null,
		},
		returnAll: true,
	});
	if (initialTransactionRes.error) return initialTransactionRes;

	const queueRes = await enqueueJob(context, {
		job: sendEmailJob,
		payload: {
			emailId: newEmailRes.data.id,
			transactionId: initialTransactionRes.data?.id ?? 0,
		},
	});
	if (queueRes.error) {
		await Promise.all([
			EmailRecipients.updateMultiple({
				where: [{ key: "email_id", operator: "=", value: newEmailRes.data.id }],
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
						value: newEmailRes.data.id,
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
						value: initialTransactionRes.data?.id ?? 0,
					},
				],
				data: {
					delivery_status: "failed",
					message:
						context.translate.english(queueRes.error.message) ||
						"Failed to queue email",
					updated_at: new Date().toISOString(),
				},
			}),
		]);
		return queueRes;
	}

	const previewDataRes = resolveEmailData({
		data: newEmailRes.data.data,
		storage: newEmailRes.data.storage_strategy,
		encryptionKey: context.config.secrets.encryption,
		mode: "preview",
	});
	if (previewDataRes.error) return previewDataRes;

	return {
		error: undefined,
		data: {
			jobId: queueRes.data.jobId,
			email: emailsFormatter.formatSingle({
				email: { ...newEmailRes.data, recipients: recipientsRes.data },
				data: previewDataRes.data,
				attachments: attachmentsRes.data,
				html: undefined,
				resendWindowDays: context.config.email.resendWindowDays,
			}),
		},
	};
};

export default sendEmail;
