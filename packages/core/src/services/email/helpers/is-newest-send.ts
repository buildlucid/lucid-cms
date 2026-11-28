import {
	EmailsRepository,
	EmailTransactionsRepository,
} from "../../../libs/repositories/index.js";
import type { ServiceFn } from "../../../utils/services/types.js";

/** Locks the email before checking whether this is its newest send. */
const isNewestSend: ServiceFn<
	[{ emailId: number; transactionId: number }],
	boolean
> = async (context, props) => {
	const Emails = new EmailsRepository(context.db);
	const EmailTransactions = new EmailTransactionsRepository(context.db);

	const lockRes = await Emails.lockForUpdate({ id: props.emailId });
	if (lockRes.error) return lockRes;

	const latestRes = await EmailTransactions.selectMultiple({
		select: ["id"],
		where: [{ key: "email_id", operator: "=", value: props.emailId }],
		orderBy: [{ column: "id", direction: "desc" }],
		limit: 1,
	});
	if (latestRes.error) return latestRes;

	return {
		error: undefined,
		data: latestRes.data?.[0]?.id === props.transactionId,
	};
};

export default isNewestSend;
