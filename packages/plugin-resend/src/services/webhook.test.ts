import { Webhook } from "svix";
import { beforeEach, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
	recordEmailDeliveryEvent: vi.fn(),
}));

vi.mock("@lucidcms/core/extension", async (importOriginal) => ({
	...(await importOriginal()),
	recordEmailDeliveryEvent: mocks.recordEmailDeliveryEvent,
}));

import webhook from "./webhook.js";

const secret = `whsec_${Buffer.from("resend-webhook-test-secret").toString("base64")}`;

/** Posts a signed Resend webhook event. */
const deliver = (type: string, data: Record<string, unknown> = {}) => {
	const rawBody = JSON.stringify({
		type,
		created_at: "2026-11-28T10:00:00.000Z",
		data: {
			created_at: "2026-11-28T10:00:00.000Z",
			email_id: "message-id",
			from: "Lucid <noreply@example.test>",
			to: ["ada@example.test"],
			subject: "Welcome",
			...data,
		},
	});
	const id = "msg_test";
	const timestamp = new Date();

	return webhook({} as never, {
		rawBody,
		headers: {
			"svix-id": id,
			"svix-timestamp": Math.floor(timestamp.getTime() / 1000).toString(),
			"svix-signature": new Webhook(secret).sign(id, timestamp, rawBody),
		},
		pluginOptions: { apiKey: "test", webhook: { enabled: true, secret } },
	});
};

beforeEach(() => {
	mocks.recordEmailDeliveryEvent.mockReset();
	mocks.recordEmailDeliveryEvent.mockResolvedValue({
		error: undefined,
		data: "updated",
	});
});

test("records a suppression as a failure, with Resend's reason", async () => {
	const result = await deliver("email.suppressed", {
		suppressed: {
			message: "The address is on the account-level suppression list.",
			type: "OnAccountSuppressionList",
		},
	});

	expect(result.data).toBe(true);
	expect(mocks.recordEmailDeliveryEvent).toHaveBeenCalledWith(
		expect.anything(),
		expect.objectContaining({
			recipients: ["ada@example.test"],
			status: "failed",
			message: "The address is on the account-level suppression list.",
		}),
	);
});

test("acknowledges events Lucid doesn't track, such as inbound mail", async () => {
	const result = await deliver("email.received");

	expect(result).toEqual({ error: undefined, data: true });
	expect(mocks.recordEmailDeliveryEvent).not.toHaveBeenCalled();
});
