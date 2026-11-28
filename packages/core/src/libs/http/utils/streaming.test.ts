import { Readable } from "node:stream";
import { Hono } from "hono";
import { describe, expect, it, vi } from "vitest";
import {
	applyRangeHeaders,
	applyStreamingHeaders,
	streamBody,
} from "./streaming.js";

describe("streaming headers", () => {
	it("sets nosniff on streamed media responses", () => {
		const headers = new Map<string, string>();
		const context = {
			header: vi.fn((key: string, value: string) => {
				headers.set(key, value);
			}),
		};

		applyStreamingHeaders(context as never, {
			key: "album/写真.png",
			contentType: "image/png",
			contentLength: 42,
		});

		expect(headers.get("X-Content-Type-Options")).toBe("nosniff");
		//* names in any language stay valid headers
		expect(headers.get("Content-Disposition")).toBe(
			"inline; filename=\"__.png\"; filename*=UTF-8''%E5%86%99%E7%9C%9F.png",
		);
	});

	it.for([
		{ contentType: "image/svg+xml; charset=utf-8", sandboxed: true },
		{ contentType: "text/html", sandboxed: true },
		{ contentType: "application/xhtml+xml", sandboxed: true },
		{ contentType: undefined, sandboxed: true },
		{ contentType: "image/png", sandboxed: false },
		{ contentType: "video/mp4", sandboxed: false },
		{ contentType: "application/pdf", sandboxed: false },
	])(
		"sandboxes $contentType only if it can run script",
		({ contentType, sandboxed }) => {
			const headers = new Map<string, string>();
			const context = {
				header: vi.fn((key: string, value: string) => {
					headers.set(key, value);
				}),
			};

			applyStreamingHeaders(context as never, {
				key: "public/file",
				contentType,
				contentLength: 42,
			});

			expect(headers.get("Content-Security-Policy")).toBe(
				sandboxed
					? "sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src data:"
					: undefined,
			);
		},
	);

	it("keeps the cache policy on partial responses", () => {
		const headers = new Map<string, string>();
		const context = {
			status: vi.fn(),
			header: vi.fn((key: string, value: string) => {
				headers.set(key, value);
			}),
		};

		applyRangeHeaders(context as never, {
			isPartial: true,
			range: { start: 0, end: 9 },
			totalSize: 100,
			cacheControl: "private, max-age=0, must-revalidate",
		});

		expect(context.status).toHaveBeenCalledWith(206);
		expect(headers.get("Cache-Control")).toBe(
			"private, max-age=0, must-revalidate",
		);
	});
});

describe("streamBody", () => {
	const fileStream = () => Readable.from([Buffer.from("file")]);

	it("sends the body for GET requests", async () => {
		const app = new Hono().get("/", (c) =>
			streamBody(c as never, fileStream()),
		);

		const response = await app.request("/");

		expect(await response.text()).toBe("file");
	});

	it("closes the body unread for HEAD requests, as Hono drops it without cancelling it", async () => {
		const file = fileStream();
		const app = new Hono().get("/", (c) => streamBody(c as never, file));

		const response = await app.request("/", { method: "HEAD" });
		await new Promise((resolve) => setTimeout(resolve));

		expect(response.body).toBeNull();
		expect(file.destroyed).toBe(true);
	});
});
