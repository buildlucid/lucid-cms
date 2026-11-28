import parseAddressList from "../../libs/email/parse-address-list.js";
import type { EmailDeliveryStatus } from "../../libs/email/types.js";
import {
	EmailsRepository,
	EmailTransactionsRepository,
} from "../../libs/repositories/index.js";
import type { ServiceFn } from "../../utils/services/types.js";
import withTransaction from "../../utils/services/with-transaction.js";
import isNewestSend from "./helpers/is-newest-send.js";

/** Matches delivery events by message ID and skips stale events or mismatched recipients. */
const recordDeliveryEvent: ServiceFn<
	[
		{
			externalMessageId: string;
			status: EmailDeliveryStatus;
			occurredAt: Date;
			recipient?: string;
			/** Provider reason shown with the send, such as a bounce response. */
			message?: string | null;
		},
	],
	"updated" | "stale" | "not-found" | "other-recipient"
> = async (context, data) => {
	const Emails = new EmailsRepository(context.db);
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

	if (data.recipient !== undefined) {
		const emailRes = await Emails.selectSingle({
			select: ["to_address"],
			where: [{ key: "id", operator: "=", value: transaction.email_id }],
		});
		if (emailRes.error) return emailRes;

		const recipient = data.recipient.toLowerCase();
		const isRecipient = parseAddressList(emailRes.data?.to_address ?? "").some(
			(address) =>
				(typeof address === "string"
					? address
					: address.email
				).toLowerCase() === recipient,
		);
		if (!isRecipient) return { error: undefined, data: "other-recipient" };
	}

	return withTransaction(
		context,
		async (context) => {
			const Emails = new EmailsRepository(context.db);
			const EmailTransactions = new EmailTransactionsRepository(context.db);

			const newestRes = await isNewestSend(context, {
				emailId: transaction.email_id,
				transactionId: transaction.id,
			});
			if (newestRes.error) return newestRes;

			const recordRes = await EmailTransactions.recordEvent({
				id: transaction.id,
				externalMessageId: data.externalMessageId,
				status: data.status,
				message: data.message,
				occurredAt: data.occurredAt.toISOString(),
			});
			if (recordRes.error) return recordRes;
			if (!recordRes.data) return { error: undefined, data: "stale" };
			if (!newestRes.data) return { error: undefined, data: "updated" };

			const emailUpdateRes = await Emails.updateSingle({
				where: [{ key: "id", operator: "=", value: transaction.email_id }],
				data: {
					current_status: data.status,
					updated_at: new Date().toISOString(),
				},
			});
			if (emailUpdateRes.error) return emailUpdateRes;

			return { error: undefined, data: "updated" };
		},
		{ isolate: true },
	);
};

export default recordDeliveryEvent;
