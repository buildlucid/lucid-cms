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
import renderEmailTemplate from "../../../libs/email/templates/render-email-template.js";
import type { EmailStrategyResponse } from "../../../libs/email/types.js";
import { copy } from "../../../libs/i18n/index.js";
import defineJob from "../../../libs/jobs/define-job.js";
import type { JobService } from "../../../libs/jobs/types.js";
import {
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
			const EmailTransactions = new EmailTransactionsRepository(context.db);

			const newestRes = await isNewestSend(context, {
				emailId: emailRes.data.id,
				transactionId: input.transactionId,
			});
			if (newestRes.error) return newestRes;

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

		try {
			result = await context.email.send(context, {
				to: emailRes.data.to_address,
				subject: emailRes.data.subject ?? "",
				from: {
					email: emailRes.data.from_address,
					name: emailRes.data.from_name,
				},
				html: htmlData ?? "",
				cc: emailRes.data.cc ?? undefined,
				bcc: emailRes.data.bcc ?? undefined,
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

	//* Commit the email status and send result together for delivery events.
	return withTransaction(context, async (context) => {
		const Emails = new EmailsRepository(context.db);
		const EmailTransactions = new EmailTransactionsRepository(context.db);

		const newestRes = await isNewestSend(context, {
			emailId: emailRes.data.id,
			transactionId: input.transactionId,
		});
		if (newestRes.error) return newestRes;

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
					...(newestRes.data && { current_status: result.deliveryStatus }),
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
					external_message_id: result.externalMessageId,
					//* Reset event ordering for the new message ID.
					last_event_at: null,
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
