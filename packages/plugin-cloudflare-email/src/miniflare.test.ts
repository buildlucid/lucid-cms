import { Miniflare } from "miniflare";
import { afterEach, describe, expect, test, vi } from "vitest";
import cloudflareEmailAdapter from "./adapter.js";

const instances: Miniflare[] = [];

afterEach(async () => {
	vi.unstubAllGlobals();
	await Promise.all(instances.splice(0).map((instance) => instance.dispose()));
});

describe("Cloudflare Send Email local binding", () => {
	test("accepts the message the adapter builds", async () => {
		const miniflare = new Miniflare({
			workers: [
				{
					config: {
						name: "email",
						compatibilityDate: "2026-12-08",
						env: {
							LUCID_EMAIL: {
								type: "send-email",
								allowedSenderAddresses: ["sender@example.com"],
							},
						},
						manifest: {
							mainModule: "index.mjs",
							modules: {
								"index.mjs": {
									type: "esm",
									contents: `
										export default {
											async fetch(request, env) {
												return Response.json(await env.LUCID_EMAIL.send(await request.json()));
											},
										};
									`,
								},
							},
						},
					},
				},
			],
		});
		instances.push(miniflare);

		//* the adapter runs in Node here, so capture its message and send it from the Worker
		let message: unknown;
		vi.stubGlobal(
			"fetch",
			vi.fn(
				async () =>
					new Response("png-bytes", {
						headers: { "content-type": "image/png" },
					}),
			),
		);
		await cloudflareEmailAdapter({}).send(
			{
				config: { email: { simulate: false } },
				env: {
					LUCID_EMAIL: {
						send: async (builder: unknown) => {
							message = builder;
							return { messageId: "captured" };
						},
					},
				},
			} as never,
			{
				to: [{ email: "user@example.com", name: "User" }],
				from: { name: "Sender", email: "sender@example.com" },
				subject: "Welcome",
				html: '<p><img src="cid:logo"></p>',
				cc: [{ email: "one@example.com" }, { email: "two@example.com" }],
				replyTo: [{ email: "reply@example.com" }],
				priority: "high",
				headers: { "X-Campaign": "welcome" },
				attachments: [
					{
						type: "url",
						url: "https://example.com/logo.png",
						filename: "logo.png",
						disposition: "inline",
						contentId: "logo",
					},
				],
				data: {},
				template: "welcome",
			},
		);
		vi.unstubAllGlobals();
		expect(message).toMatchObject({
			attachments: [{ disposition: "inline", contentId: "logo" }],
		});

		const response = await miniflare.dispatchFetch("http://localhost", {
			method: "POST",
			body: JSON.stringify(message),
		});

		expect(response.status).toBe(200);
		expect(await response.json()).toEqual({ messageId: expect.any(String) });
	});
});
