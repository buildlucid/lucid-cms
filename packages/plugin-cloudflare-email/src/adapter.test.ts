import { copy } from "@lucidcms/core";
import type { EmailAdapterSendParams } from "@lucidcms/core/types";
import { describe, expect, test, vi } from "vitest";
import cloudflareEmailAdapter from "./adapter.js";

const email: EmailAdapterSendParams = {
	to: "user@example.com",
	from: { name: "Sender", email: "sender@example.com" },
	subject: "Welcome",
	html: "<p>Welcome</p>",
	priority: "normal",
	data: {},
	template: "welcome",
};

const createContext = (props: {
	env?: Record<string, unknown>;
	simulate?: boolean;
}) =>
	({
		config: { email: { simulate: props.simulate ?? false } },
		env: props.env ?? {},
	}) as never;

describe("Cloudflare email adapter", () => {
	test("sends Lucid's email through the binding with its priority headers", async () => {
		const send = vi.fn(async () => ({ messageId: "message-1" }));
		const adapter = cloudflareEmailAdapter({ binding: "MAIL" });

		const result = await adapter.send(
			createContext({ env: { MAIL: { send } } }),
			{
				...email,
				text: "Welcome",
				cc: "one@example.com, two@example.com",
				bcc: "three@example.com",
				replyTo: "reply@example.com",
				priority: "high",
				headers: { "X-Campaign": "welcome" },
			},
		);

		expect(send).toHaveBeenCalledWith({
			from: { name: "Sender", email: "sender@example.com" },
			to: ["user@example.com"],
			subject: "Welcome",
			html: "<p>Welcome</p>",
			text: "Welcome",
			cc: ["one@example.com", "two@example.com"],
			bcc: ["three@example.com"],
			replyTo: "reply@example.com",
			headers: {
				Importance: "high",
				Priority: "urgent",
				"X-Priority": "1",
				"X-Campaign": "welcome",
			},
		});
		expect(result).toEqual({
			success: true,
			deliveryStatus: "sent",
			message: copy("server:plugin.cloudflare.email.send.success"),
			externalMessageId: "message-1",
			data: null,
		});
	});

	test("skips the binding when email is simulated", async () => {
		const send = vi.fn();
		const adapter = cloudflareEmailAdapter({});

		const result = await adapter.send(
			createContext({ env: { LUCID_EMAIL: { send } }, simulate: true }),
			email,
		);

		expect(result.success).toBe(true);
		expect(send).not.toHaveBeenCalled();
	});

	test("fails when the binding isn't in the environment", async () => {
		const adapter = cloudflareEmailAdapter({});

		const result = await adapter.send(createContext({}), email);

		expect(result).toEqual({
			success: false,
			deliveryStatus: "failed",
			message: copy("server:plugin.cloudflare.email.binding.missing", {
				data: { binding: "LUCID_EMAIL" },
			}),
		});
	});

	test("fails rather than drop reply-to addresses past the first", async () => {
		const send = vi.fn();
		const adapter = cloudflareEmailAdapter({});

		const result = await adapter.send(
			createContext({ env: { LUCID_EMAIL: { send } } }),
			{ ...email, replyTo: "one@example.com, two@example.com" },
		);

		expect(result.message).toEqual(
			copy("server:plugin.cloudflare.email.reply.to.multiple"),
		);
		expect(send).not.toHaveBeenCalled();
	});

	test("explains Cloudflare's daily limit and passes on other errors", async () => {
		const send = vi
			.fn()
			.mockRejectedValueOnce(
				Object.assign(new Error("Daily limit exceeded"), {
					code: "E_DAILY_LIMIT_EXCEEDED",
				}),
			)
			.mockRejectedValueOnce(
				Object.assign(new Error("Sender not verified"), {
					code: "E_SENDER_NOT_VERIFIED",
				}),
			);
		const adapter = cloudflareEmailAdapter({});
		const context = createContext({ env: { LUCID_EMAIL: { send } } });

		const dailyLimit = await adapter.send(context, email);
		const notVerified = await adapter.send(context, email);

		expect(dailyLimit.message).toEqual(
			copy("server:plugin.cloudflare.email.send.daily.limit"),
		);
		expect(notVerified.message).toEqual(copy.literal("Sender not verified"));
		expect(notVerified.success).toBe(false);
	});
});
