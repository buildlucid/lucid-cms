import z from "zod";
import type { ServiceResponse } from "../../utils/services/types.js";
import { copy } from "../i18n/index.js";
import type { EmailAddress, EmailRecipient } from "./types.js";

const MAX_RECIPIENTS = 50;

const emailRecipientSchema = z.union([
	z.string().trim().pipe(z.email()),
	z.object({
		email: z.string().trim().pipe(z.email()),
		name: z.string().trim().min(1).optional(),
	}),
]);

export const emailRecipientsSchema = z.union([
	emailRecipientSchema,
	z.array(emailRecipientSchema).min(1).max(MAX_RECIPIENTS),
]);

/** Normalizes recipients to address objects. Omitted optional lines return an empty list. */
export const normalizeEmailRecipients = (
	recipients: EmailRecipient | EmailRecipient[] | undefined,
	options: { optional?: boolean } = {},
): Awaited<ServiceResponse<EmailAddress[]>> => {
	if (recipients === undefined && options.optional) {
		return { error: undefined, data: [] };
	}

	const result = emailRecipientsSchema.safeParse(recipients);
	if (!result.success) {
		return {
			error: {
				type: "validation",
				name: copy("server:core.errors.validation.name"),
				message: copy("server:core.errors.validation.message"),
				status: 400,
				issues: result.error.issues,
			},
			data: undefined,
		};
	}

	const list = Array.isArray(result.data) ? result.data : [result.data];
	return {
		error: undefined,
		data: list.map((recipient) =>
			typeof recipient === "string" ? { email: recipient } : recipient,
		),
	};
};
