import type { ServiceContext, Toolkit } from "@lucidcms/core/types";
import { describe, expect, test, vi } from "vitest";
import { STORE_CACHE_TAG } from "../constants.js";
import readStoredPage from "./read-stored-page.js";
import trackContentReads from "./track-content-reads.js";

const tokens: Record<string, string> = {};

vi.mock(import("@lucidcms/core/extension"), async (importOriginal) => ({
	...(await importOriginal()),
	getCacheTagTokens: async (_context, tags) =>
		Object.fromEntries(tags.map((tag) => [tag, tokens[tag] ?? "0"])),
}));

const store = new Map<string, unknown>();
/** Each request gets its own context, and with it its own memo of tag tokens. */
const request = () =>
	({
		config: {
			collections: [
				{
					key: "page",
					config: {
						publishing: {
							environments: [{ key: "production" }, { key: "staging" }],
						},
					},
				},
			],
		},
		kv: {
			get: async (_context: unknown, { key }: { key: string }) =>
				store.get(key) ?? null,
		},
	}) as unknown as ServiceContext;

const toolkit = {
	documents: {
		getSingle: vi.fn(async () => ({ error: undefined, data: {} })),
		getMultiple: vi.fn(async () => ({ error: undefined, data: {} })),
	},
	media: {
		getSingle: vi.fn(async () => ({ error: undefined, data: {} })),
	},
} as unknown as Toolkit;

describe("stored pages", () => {
	test("stay current until a version of a collection the page read changes", async () => {
		const tracked = await trackContentReads(toolkit, request());
		await tracked.toolkit.documents.getSingle({
			collectionKey: "page",
			version: "latest",
		});
		await tracked.toolkit.documents.getMultiple({
			collectionKey: "page",
			version: "latest",
		});
		await tracked.toolkit.documents.getMultiple({
			collectionKey: "blog",
			version: "latest",
		});

		const page = {
			body: "<h1>Home</h1>",
			contentType: "text/html; charset=utf-8",
			tokens: await tracked.tokens(),
		};
		expect(page.tokens).toEqual({
			[STORE_CACHE_TAG]: "0",
			"content-documents:page:latest": "0",
			"content-documents-every-version:page": "0",
			"content-documents:blog:latest": "0",
			"content-documents-every-version:blog": "0",
		});
		store.set("home", page);

		tokens["content-documents:menu:latest"] = "1";
		await expect(readStoredPage(request(), "home")).resolves.toEqual(page);

		tokens["content-documents:blog:latest"] = "1";
		await expect(readStoredPage(request(), "home")).resolves.toBeNull();
	});

	test("go stale when the version they read changes, but not when another version does", async () => {
		const tracked = await trackContentReads(toolkit, request());
		await tracked.toolkit.documents.getSingle({
			collectionKey: "page",
			version: "production",
		});
		const page = {
			body: "<h1>About</h1>",
			contentType: "text/html; charset=utf-8",
			tokens: await tracked.tokens(),
		};
		store.set("about", page);

		tokens["content-documents:page:latest"] = "1";
		await expect(readStoredPage(request(), "about")).resolves.toEqual(page);

		tokens["content-documents:page:production"] = "1";
		await expect(readStoredPage(request(), "about")).resolves.toBeNull();
	});

	test("go stale when every version changes, such as a delete", async () => {
		const tracked = await trackContentReads(toolkit, request());
		await tracked.toolkit.documents.getSingle({
			collectionKey: "page",
			version: "staging",
		});
		store.set("staging", {
			body: "<h1>Staging</h1>",
			contentType: "text/html; charset=utf-8",
			tokens: await tracked.tokens(),
		});

		tokens["content-documents-every-version:page"] = "1";
		await expect(readStoredPage(request(), "staging")).resolves.toBeNull();
	});

	test("pages that read one media item go stale when any media changes, such as its video's poster", async () => {
		const tracked = await trackContentReads(toolkit, request());
		await tracked.toolkit.media.getSingle({ id: 7 });
		store.set("video", {
			body: "<video></video>",
			contentType: "text/html; charset=utf-8",
			tokens: await tracked.tokens(),
		});

		tokens["content-media"] = "2";
		await expect(readStoredPage(request(), "video")).resolves.toBeNull();
	});

	test("go stale when the site cache is cleared, even without content reads", async () => {
		const tracked = await trackContentReads(toolkit, request());
		store.set("robots", {
			body: "User-agent: *",
			contentType: "text/plain; charset=utf-8",
			tokens: await tracked.tokens(),
		});

		tokens[STORE_CACHE_TAG] = "1";
		await expect(readStoredPage(request(), "robots")).resolves.toBeNull();
	});
});
