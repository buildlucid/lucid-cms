import { copy } from "@lucidcms/core";
import { recordEmailDeliveryEvent } from "@lucidcms/core/extension";
import { beforeEach, expect, test, vi } from "vitest";
import queue from "./worker.js";

vi.mock("@lucidcms/core/extension", async (importOriginal) => ({
	...(await importOriginal<typeof import("@lucidcms/core/extension")>()),
	recordEmailDeliveryEvent: vi.fn(),
}));

const record = vi.mocked(recordEmailDeliveryEvent);

beforeEach(() => record.mockReset());

const createMessage = (body: unknown) => ({
	body,
	ack: vi.fn(),
	retry: vi.fn(),
});

const event = {
	type: "cf.email.sending.message.delivered",
	payload: { messageId: "message-1", recipient: "user@example.net" },
	metadata: { eventTimestamp: "2026-06-01T02:48:57.132Z" },
};

const consume = (messages: ReturnType<typeof createMessage>[]) =>
	queue({
		event: { queue: "my-site-lucid-email-events", messages } as never,
		env: {},
		ctx: { waitUntil: vi.fn() },
		invocation: { getServiceContext: async () => ({}) } as never,
	});

test("acknowledges recorded events and retries ones whose send isn't stored yet", async () => {
	record
		.mockResolvedValueOnce({ error: undefined, data: "updated" })
		.mockResolvedValueOnce({ error: undefined, data: "not-found" })
		.mockResolvedValueOnce({ error: undefined, data: "other-recipient" });
	const messages = [
		createMessage(event),
		createMessage(event),
		createMessage(event),
	];

	await consume(messages);

	expect(messages[0]?.ack).toHaveBeenCalledOnce();
	expect(messages[1]?.retry).toHaveBeenCalledWith({ delaySeconds: 30 });
	expect(messages[1]?.ack).not.toHaveBeenCalled();
	expect(messages[2]?.ack).toHaveBeenCalledOnce();
});

test("acknowledges messages that aren't events, and retries failed records", async () => {
	record.mockResolvedValueOnce({
		error: { type: "basic", message: copy.literal("Database unavailable") },
		data: undefined,
	});
	const invalid = createMessage({ version: 1, jobId: "job" });
	const failed = createMessage(event);

	await consume([invalid, failed]);

	expect(invalid.ack).toHaveBeenCalledOnce();
	expect(failed.retry).toHaveBeenCalledWith();
	expect(record).toHaveBeenCalledOnce();
});
