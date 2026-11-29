import { z } from "@lucidcms/core";
import type { EmailDeliveryStatus } from "@lucidcms/core/types";
import normalizeMessageId from "./normalize-message-id.js";

/** Maps Email Sending events to Lucid statuses. */
const eventStatuses = new Map<string, EmailDeliveryStatus>([
	["cf.email.sending.message.delivered", "delivered"],
	["cf.email.sending.message.deferred", "delayed"],
	["cf.email.sending.message.bounced", "bounced"],
	["cf.email.sending.message.failed", "failed"],
	["cf.email.sending.message.rejected", "failed"],
	["cf.email.sending.message.complained", "complained"],
]);

const eventSchema = z.object({
	type: z.string(),
	payload: z.object({
		messageId: z.string().min(1),
		recipient: z.string().min(1),
		delivery: z.object({ smtpResponse: z.string().optional() }).optional(),
		bounce: z.object({ reason: z.string().optional() }).optional(),
		rejection: z.object({ detail: z.string().optional() }).optional(),
		failure: z.object({ reason: z.string().optional() }).optional(),
	}),
	metadata: z.object({ eventTimestamp: z.iso.datetime({ offset: true }) }),
});

const parseDeliveryEvent = (body: unknown) => {
	const result = eventSchema.safeParse(body);
	if (!result.success) return undefined;

	const event = result.data;
	const status = eventStatuses.get(event.type);
	if (!status) return undefined;

	return {
		externalMessageId: normalizeMessageId(event.payload.messageId),
		status,
		occurredAt: new Date(event.metadata.eventTimestamp),
		recipients: [event.payload.recipient],
		//* a delivery clears an earlier deferral's reason
		message:
			status === "delivered"
				? null
				: (event.payload.delivery?.smtpResponse ??
					event.payload.bounce?.reason ??
					event.payload.rejection?.detail ??
					event.payload.failure?.reason ??
					null),
	};
};

export default parseDeliveryEvent;
