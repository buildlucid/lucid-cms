import type { NodemailerError, SentMessageInfo } from "nodemailer";

/** Rejected recipients and the server's reply. */
const getRejectedRecipients = (info: SentMessageInfo) => {
	const errors: NodemailerError[] = info.rejectedErrors ?? [];
	return info.rejected?.map((email) => {
		const error = errors.find((rejection) => rejection.recipient === email);
		return { email, message: error?.response ?? error?.message ?? null };
	});
};

export default getRejectedRecipients;
