import { Buffer } from "node:buffer";
import { copy } from "@lucidcms/core";
import { afterEach, expect, test, vi } from "vitest";
import { MAX_ATTACHMENT_BYTES } from "../constants.js";
import fetchAttachments from "./fetch-attachments.js";

afterEach(() => vi.unstubAllGlobals());

test("downloads attachments as base64, typing a generic response by its filename", async () => {
	vi.stubGlobal(
		"fetch",
		vi.fn(
			async (url: string) =>
				new Response(url.endsWith(".png") ? "png-bytes" : "pdf-bytes", {
					headers: { "content-type": "application/octet-stream" },
				}),
		),
	);

	const result = await fetchAttachments([
		{
			type: "url",
			url: "https://example.com/logo.png",
			filename: "logo.png",
			disposition: "inline",
			contentId: "logo",
		},
		{
			type: "url",
			url: "https://example.com/invoice.pdf",
			filename: "invoice.pdf",
			contentType: "application/pdf",
		},
	]);

	expect(result).toEqual({
		error: undefined,
		data: [
			{
				disposition: "inline",
				contentId: "logo",
				filename: "logo.png",
				type: "image/png",
				content: Buffer.from("png-bytes").toString("base64"),
			},
			{
				disposition: "attachment",
				filename: "invoice.pdf",
				type: "application/pdf",
				content: Buffer.from("pdf-bytes").toString("base64"),
			},
		],
	});
});

test.each([404, 206])(
	"fails when an attachment URL responds with %i",
	async (status) => {
		vi.stubGlobal(
			"fetch",
			vi.fn(async () => new Response("partial", { status })),
		);

		const result = await fetchAttachments([
			{
				type: "url",
				url: "https://example.com/gone.pdf",
				filename: "gone.pdf",
			},
		]);

		expect(result.error?.message).toEqual(
			copy("server:plugin.cloudflare.email.attachments.response.unsuccessful"),
		);
	},
);

test("stops downloading once attachments together pass Cloudflare's message limit", async () => {
	const chunk = new Uint8Array(1024 * 1024);
	const cancel = vi.fn();
	/** A file of `size` MiB, read a chunk at a time. */
	const createFile = (size: number) => {
		let sent = 0;
		return new ReadableStream<Uint8Array>({
			pull: (controller) => {
				if (sent === size) {
					controller.close();
					return;
				}
				sent += 1;
				controller.enqueue(chunk);
			},
			cancel,
		});
	};
	vi.stubGlobal(
		"fetch",
		vi
			.fn()
			.mockResolvedValueOnce(new Response(createFile(15)))
			.mockResolvedValueOnce(new Response(createFile(15))),
	);

	//* each file is under the limit, but the second takes them past it
	const result = await fetchAttachments([
		{ type: "url", url: "https://example.com/one.zip", filename: "one.zip" },
		{ type: "url", url: "https://example.com/two.zip", filename: "two.zip" },
	]);

	expect(result.error?.message).toEqual(
		copy("server:plugin.cloudflare.email.attachments.too.large", {
			data: { max: MAX_ATTACHMENT_BYTES },
		}),
	);
	expect(cancel).toHaveBeenCalledOnce();
});
