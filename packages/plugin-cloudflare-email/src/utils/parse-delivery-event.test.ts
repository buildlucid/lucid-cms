import { expect, test } from "vitest";
import parseDeliveryEvent from "./parse-delivery-event.js";

/** An Email Sending event of `type`, as Cloudflare publishes it to the queue. */
const createEvent = (type: string, payload: Record<string, unknown> = {}) => ({
	type,
	source: { type: "email.sending", zoneId: "zone", domain: "example.com" },
	payload: {
		eventId: "0190d0c4-7e9a-7b3c-9f12-1a2b3c4d5e6f",
		messageId: "<0101018f7d0c4d9a-msg-deadbeef>",
		sender: "noreply@example.com",
		recipient: "user@example.net",
		terminal: true,
		...payload,
	},
	metadata: { eventTimestamp: "2026-06-01T02:48:57.132Z" },
});

test("reads events as Lucid statuses, keeping the reason for failures", () => {
	expect(
		parseDeliveryEvent(
			createEvent("cf.email.sending.message.bounced", {
				delivery: { smtpResponse: "550 No such user" },
			}),
		),
	).toEqual({
		externalMessageId: "0101018f7d0c4d9a-msg-deadbeef",
		status: "bounced",
		occurredAt: new Date("2026-06-01T02:48:57.132Z"),
		recipients: ["user@example.net"],
		message: "550 No such user",
	});
	expect(
		parseDeliveryEvent(
			createEvent("cf.email.sending.message.delivered", {
				delivery: { smtpResponse: "250 2.0.0 OK" },
			}),
		),
	).toMatchObject({ status: "delivered", message: null });
	expect(
		parseDeliveryEvent(
			createEvent("cf.email.sending.message.rejected", {
				rejection: { reason: "suppressed", detail: "Recipient is suppressed" },
			}),
		),
	).toMatchObject({ status: "failed", message: "Recipient is suppressed" });
	expect(
		parseDeliveryEvent(createEvent("cf.email.sending.message.deferred")),
	).toMatchObject({ status: "delayed" });
});

test("ignores messages that aren't Email Sending events", () => {
	expect(parseDeliveryEvent({ version: 1, jobId: "job" })).toBeUndefined();
	expect(
		parseDeliveryEvent(createEvent("cf.email.sending.message.opened")),
	).toBeUndefined();
});
