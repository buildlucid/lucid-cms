import summarizeDeliveryStatus from "../../libs/email/summarize-delivery-status.js";
import type { EmailDeliveryStatus } from "../../libs/email/types.js";
import {
	EmailRecipientsRepository,
	EmailsRepository,
	EmailTransactionsRepository,
} from "../../libs/repositories/index.js";
import type { ServiceFn } from "../../utils/services/types.js";
import withTransaction from "../../utils/services/with-transaction.js";
import isNewestSend from "./helpers/is-newest-send.js";

/** Applies newer events to named recipients when the message ID matches the latest send. */
const recordDeliveryEvent: ServiceFn<
	[
		{
			externalMessageId: string;
			recipients: string[];
			status: EmailDeliveryStatus;
			occurredAt: Date;
			/** Provider reason shown with the recipient, such as a bounce response. */
			message?: string | null;
		},
	],
	"updated" | "stale" | "not-found"
> = async (context, data) => {
	if (data.recipients.length === 0) return { error: undefined, data: "stale" };

	const EmailTransactions = new EmailTransactionsRepository(context.db);

	const transactionRes = await EmailTransactions.selectSingle({
		select: ["id", "email_id"],
		where: [
			{
				key: "external_message_id",
				operator: "=",
				value: data.externalMessageId,
			},
		],
	});
	if (transactionRes.error) return transactionRes;

	const transaction = transactionRes.data;
	//* an event can arrive before the send has stored its message ID
	if (!transaction) return { error: undefined, data: "not-found" };

	return withTransaction(
		context,
		async (context) => {
			const Emails = new EmailsRepository(context.db);
			const EmailRecipients = new EmailRecipientsRepository(context.db);
			const EmailTransactions = new EmailTransactionsRepository(context.db);

			const newestRes = await isNewestSend(context, {
				emailId: transaction.email_id,
				transactionId: transaction.id,
			});
			if (newestRes.error) return newestRes;

			//* Recheck the message ID under the email lock because a retry can replace it.
			const currentRes = await EmailTransactions.selectSingle({
				select: ["id"],
				where: [
					{ key: "id", operator: "=", value: transaction.id },
					{
						key: "external_message_id",
						operator: "=",
						value: data.externalMessageId,
					},
				],
			});
			if (currentRes.error) return currentRes;
			if (!newestRes.data || !currentRes.data) {
				return { error: undefined, data: "stale" };
			}

			const recordRes = await EmailRecipients.recordEvent({
				emailId: transaction.email_id,
				addresses: data.recipients,
				status: data.status,
				message: data.message,
				occurredAt: data.occurredAt.toISOString(),
			});
			if (recordRes.error) return recordRes;
			if (!recordRes.data) return { error: undefined, data: "stale" };

			const toRes = await EmailRecipients.selectMultiple({
				select: ["delivery_status"],
				where: [
					{ key: "email_id", operator: "=", value: transaction.email_id },
					{ key: "kind", operator: "=", value: "to" },
				],
			});
			if (toRes.error) return toRes;

			const status = summarizeDeliveryStatus(
				toRes.data?.map((recipient) => recipient.delivery_status) ?? [],
			);
			if (status) {
				const emailUpdateRes = await Emails.updateSingle({
					where: [{ key: "id", operator: "=", value: transaction.email_id }],
					data: {
						current_status: status,
						updated_at: new Date().toISOString(),
					},
				});
				if (emailUpdateRes.error) return emailUpdateRes;
			}

			return { error: undefined, data: "updated" };
		},
		{ isolate: true },
	);
};

export default recordDeliveryEvent;
