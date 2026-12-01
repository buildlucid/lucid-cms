import z from "zod";
import constants from "../../../constants/constants.js";
import { normalizeEmailAttachments } from "../../../libs/email/attachments.js";
import isEmailSimulated from "../../../libs/email/is-simulated.js";
import {
	createStoredEmailData,
	hasNeverStoreEmailStorageRules,
	resolveEmailData,
	stripNeverStoreEmailData,
} from "../../../libs/email/storage/index.js";
import summarizeDeliveryStatus from "../../../libs/email/summarize-delivery-status.js";
import renderEmailTemplate from "../../../libs/email/templates/render-email-template.js";
import type {
	EmailRecipientKind,
	EmailStrategyResponse,
} from "../../../libs/email/types.js";
import { copy } from "../../../libs/i18n/index.js";
import defineJob from "../../../libs/jobs/define-job.js";
import type { JobService } from "../../../libs/jobs/types.js";
import {
	EmailRecipientsRepository,
	EmailsRepository,
	EmailTransactionsRepository,
} from "../../../libs/repositories/index.js";
import type { LucidErrorData } from "../../../types/errors.js";
import { LucidError } from "../../../utils/errors/index.js";
import withTransaction from "../../../utils/services/with-transaction.js";
import isNewestSend from "../helpers/is-newest-send.js";

const input = z.object({
	emailId: z.number().int().positive(),
	transactionId: z.number().int().nonnegative(),
});

const sendEmail: JobService<z.infer<typeof input>> = async ({
	context,
	input,
}) => {
	const Emails = new EmailsRepository(context.db);
	const EmailTransactions = new EmailTransactionsRepository(context.db);

	//* Skip redelivered jobs after the provider accepts this attempt.
	const attemptRes = await EmailTransactions.selectSingle({
		select: ["delivery_status"],
		where: [{ key: "id", operator: "=", value: input.transactionId }],
	});
	if (attemptRes.error) return attemptRes;
	const attempt = attemptRes.data?.delivery_status;
	if (
		attempt !== undefined &&
		attempt !== "scheduled" &&
		attempt !== "failed"
	) {
		return { error: undefined, data: undefined };
	}

	//* the worker delivers every stored email, including system ones hidden from people
	const emailRes = await Emails.selectSingleById({
		id: input.emailId,
		includeSystem: true,
		validation: {
			enabled: true,
			defaultError: {
				message: copy("server:core.email.not.found.message"),
				status: 404,
			},
		},
	});
	if (emailRes.error) return emailRes;

	const sendDataRes = resolveEmailData({
		data: emailRes.data.data,
		storage: emailRes.data.storage_strategy,
		encryptionKey: context.config.secrets.encryption,
		mode: "send",
	});
	const hasNeverStoreRes = hasNeverStoreEmailStorageRules(
		emailRes.data.storage_strategy,
	);
	const attachmentsRes = normalizeEmailAttachments(
		emailRes.data.attachments?.map((attachment) => ({
			type: attachment.type,
			url: attachment.url,
			filename: attachment.filename,
			contentType: attachment.content_type ?? undefined,
			...(attachment.disposition === "inline"
				? {
						disposition: "inline" as const,
						contentId: attachment.content_id ?? undefined,
					}
				: {
						disposition: "attachment" as const,
					}),
		})),
	);

	let preSendError: LucidErrorData | undefined =
		sendDataRes.error ?? hasNeverStoreRes.error ?? attachmentsRes.error;
	let sendData: Record<string, unknown> | null = null;
	let hasNeverStore = false;
	let htmlData: string | undefined;

	if (preSendError === undefined) {
		sendData = sendDataRes.error ? null : sendDataRes.data;
		hasNeverStore = hasNeverStoreRes.error ? false : hasNeverStoreRes.data;

		const html = await renderEmailTemplate(context, {
			template: emailRes.data.template,
			data: sendData,
		});
		if (html.error) {
			preSendError = html.error;
		} else {
			htmlData = html.data;
		}
	}

	if (preSendError) {
		const failure = preSendError;
		const failedRes = await withTransaction(context, async (context) => {
			const Emails = new EmailsRepository(context.db);
			const EmailRecipients = new EmailRecipientsRepository(context.db);
			const EmailTransactions = new EmailTransactionsRepository(context.db);

			const newestRes = await isNewestSend(context, {
				emailId: emailRes.data.id,
				transactionId: input.transactionId,
			});
			if (newestRes.error) return newestRes;

			if (newestRes.data) {
				const recipientsUpdateRes = await EmailRecipients.updateMultiple({
					where: [{ key: "email_id", operator: "=", value: emailRes.data.id }],
					data: {
						delivery_status: "failed",
						message: null,
						last_event_at: null,
						updated_at: new Date().toISOString(),
					},
				});
				if (recipientsUpdateRes.error) return recipientsUpdateRes;
			}

			const [emailUpdateRes, transactionUpdateRes] = await Promise.all([
				Emails.updateSingle({
					where: [{ key: "id", operator: "=", value: emailRes.data.id }],
					data: {
						...(newestRes.data && { current_status: "failed" }),
						attempt_count: (emailRes.data.attempt_count ?? 0) + 1,
						last_attempted_at: new Date().toISOString(),
						updated_at: new Date().toISOString(),
					},
				}),
				EmailTransactions.updateSingle({
					where: [{ key: "id", operator: "=", value: input.transactionId }],
					data: {
						delivery_status: "failed",
						message: context.translate.english(failure.message) ?? null,
						//* Discard events for the previous attempt after resetting recipients.
						external_message_id: null,
						updated_at: new Date().toISOString(),
					},
				}),
			]);
			if (emailUpdateRes.error) return emailUpdateRes;
			if (transactionUpdateRes.error) return transactionUpdateRes;

			return { error: undefined, data: undefined };
		});
		if (failedRes.error) return failedRes;

		return {
			error: failure,
			data: undefined,
		};
	}

	let result: EmailStrategyResponse;
	if (isEmailSimulated(context)) {
		result = {
			success: true,
			deliveryStatus: "sent",
			message: copy("server:core.email.successfully.sent"),
			data: null,
		};
	} else {
		const { [constants.email.headers.replyTo]: replyTo, ...headers } =
			emailRes.data.headers ?? {};
		const recipientsOf = (kind: EmailRecipientKind) =>
			emailRes.data.recipients
				.filter((recipient) => recipient.kind === kind)
				.map((recipient) => ({
					email: recipient.address,
					...(recipient.name && { name: recipient.name }),
				}));
		const cc = recipientsOf("cc");
		const bcc = recipientsOf("bcc");
		//* Load `html-to-text` on demand to keep it out of startup.
		const { default: htmlToText } =
			await import("../../../libs/email/html-to-text.js");

		try {
			result = await context.email.send(context, {
				to: recipientsOf("to"),
				subject: emailRes.data.subject ?? "",
				from: {
					email: emailRes.data.from_address,
					name: emailRes.data.from_name,
				},
				html: htmlData ?? "",
				text: htmlToText(htmlData ?? ""),
				...(cc.length > 0 && { cc }),
				...(bcc.length > 0 && { bcc }),
				replyTo,
				priority: emailRes.data.priority,
				headers,
				attachments: attachmentsRes.data,
				data: sendData ?? {},
				template: emailRes.data.template,
			});
		} catch (error) {
			result = {
				success: false,
				deliveryStatus: "failed",
				message:
					error instanceof Error
						? copy.literal(error.message)
						: copy("server:core.email.failed.to.send"),
				externalMessageId: null,
			};
		}
	}

	const shouldStripNeverStore =
		result.success === true && hasNeverStore === true;
	let cleanedData: Record<string, unknown> | null | undefined;

	if (shouldStripNeverStore) {
		const strippedDataRes = stripNeverStoreEmailData({
			data: sendData,
			storage: emailRes.data.storage_strategy,
		});
		if (strippedDataRes.error) return strippedDataRes;

		const cleanedDataRes = createStoredEmailData({
			data: strippedDataRes.data,
			storage: emailRes.data.storage_strategy,
			encryptionKey: context.config.secrets.encryption,
			options: {
				encryptNeverStore: false,
			},
		});
		if (cleanedDataRes.error) return cleanedDataRes;

		cleanedData = cleanedDataRes.data;
	}

	//* Record individual refusals. Only `to` recipients determine the email status.
	const rejections = new Map(
		result.rejectedRecipients?.map((rejection) => [
			rejection.email.toLowerCase(),
			rejection.message,
		]),
	);
	const isRejected = (recipient: { address: string }) =>
		rejections.has(recipient.address.toLowerCase());
	const emailStatus =
		summarizeDeliveryStatus(
			emailRes.data.recipients
				.filter((recipient) => recipient.kind === "to")
				.map((recipient) =>
					isRejected(recipient) ? "failed" : result.deliveryStatus,
				),
		) ?? result.deliveryStatus;

	//* Commit the email status and send result together for delivery events.
	return withTransaction(context, async (context) => {
		const Emails = new EmailsRepository(context.db);
		const EmailRecipients = new EmailRecipientsRepository(context.db);
		const EmailTransactions = new EmailTransactionsRepository(context.db);

		const newestRes = await isNewestSend(context, {
			emailId: emailRes.data.id,
			transactionId: input.transactionId,
		});
		if (newestRes.error) return newestRes;

		//* Reset event ordering for the newest send.
		if (newestRes.data) {
			const recipientsUpdateRes = await EmailRecipients.updateMultiple({
				where: [{ key: "email_id", operator: "=", value: emailRes.data.id }],
				data: {
					delivery_status: result.deliveryStatus,
					message: null,
					last_event_at: null,
					updated_at: new Date().toISOString(),
				},
			});
			if (recipientsUpdateRes.error) return recipientsUpdateRes;

			for (const recipient of emailRes.data.recipients.filter(isRejected)) {
				const rejectedRes = await EmailRecipients.updateMultiple({
					where: [
						{ key: "email_id", operator: "=", value: emailRes.data.id },
						{ key: "address", operator: "=", value: recipient.address },
					],
					data: {
						delivery_status: "failed",
						message: rejections.get(recipient.address.toLowerCase()) ?? null,
					},
				});
				if (rejectedRes.error) return rejectedRes;
			}
		}

		const [updateRes, emailTransactionRes] = await Promise.all([
			Emails.updateSingle({
				where: [
					{
						key: "id",
						operator: "=",
						value: emailRes.data.id,
					},
				],
				data: {
					...(newestRes.data && { current_status: emailStatus }),
					attempt_count: (emailRes.data.attempt_count ?? 0) + 1,
					last_attempted_at: new Date().toISOString(),
					updated_at: new Date().toISOString(),
					...(cleanedData !== undefined ? { data: cleanedData } : {}),
				},
			}),
			EmailTransactions.updateSingle({
				where: [
					{
						key: "id",
						operator: "=",
						value: input.transactionId,
					},
				],
				data: {
					delivery_status: result.deliveryStatus,
					message: result.success
						? null
						: (context.translate.english(result.message) ?? null),
					strategy_data: result.data,
					external_message_id: result.externalMessageId ?? null,
					updated_at: new Date().toISOString(),
				},
			}),
		]);

		if (updateRes.error) return updateRes;
		if (emailTransactionRes.error) return emailTransactionRes;

		return {
			error: undefined,
			data: undefined,
		};
	});
};

export const sendEmailJob = defineJob({
	key: "core:send-email",
	version: 1,
	input,
	handler: async (args) => {
		const result = await sendEmail(args);
		if (result.error) throw new LucidError(result.error);
	},
	describe: ({ input: { emailId, transactionId } }) => ({
		emailId,
		transactionId,
	}),
});
