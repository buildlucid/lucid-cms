import type { ServiceContext } from "@lucidcms/core/types";
import { describe, expect, test, vi } from "vitest";
import {
	DEFAULT_STORE_LIFETIME_SECONDS,
	STORE_CACHE_TAG,
} from "../constants.js";
import type { SiteState } from "../types.js";
import createFragmentCache from "./create-fragment-cache.js";

const tokens: Record<string, string> = {};
const getCacheTagTokens = vi.fn(async (_context: unknown, tags: string[]) =>
	Object.fromEntries(tags.map((tag) => [tag, tokens[tag] ?? "0"])),
);

vi.mock(import("@lucidcms/core/extension"), async (importOriginal) => ({
	...(await importOriginal()),
	getCacheTagTokens: (context: unknown, tags: string[]) =>
		getCacheTagTokens(context, tags),
}));

const store = new Map<string, unknown>();
const lifetimes = new Map<string, number | undefined>();
/** Each request renders with its own context, and with it its own memo of tag tokens. */
const request = () =>
	({
		context: {
			kv: {
				get: async (_context: unknown, { key }: { key: string }) =>
					store.get(key) ?? null,
				set: async (
					_context: unknown,
					{
						key,
						value,
						ttlSeconds,
					}: { key: string; value: unknown; ttlSeconds?: number },
				) => {
					store.set(key, value);
					lifetimes.set(key, ttlSeconds);
				},
			},
		} as unknown as ServiceContext,
	}) as SiteState;

const cache = createFragmentCache();
const save = async (key: string, value: string, tags: string[]) => {
	const state = request();
	await cache.get({ key, state });
	await cache.set({ key, value, seconds: null, tags, state });
};

describe("createFragmentCache", () => {
	test("reuses a saved section until a collection it's tagged with changes", async () => {
		await save("nav", "<nav></nav>", ["content-documents:menu"]);
		await expect(cache.get({ key: "nav", state: request() })).resolves.toBe(
			"<nav></nav>",
		);

		tokens["content-documents:page"] = "1";
		tokens["content-documents"] = "1";
		await expect(cache.get({ key: "nav", state: request() })).resolves.toBe(
			"<nav></nav>",
		);

		tokens["content-documents:menu"] = "1";
		await expect(
			cache.get({ key: "nav", state: request() }),
		).resolves.toBeNull();
	});

	test("goes stale when the site cache is cleared, even without tags", async () => {
		await save("banner", "<aside></aside>", []);
		tokens[STORE_CACHE_TAG] = "1";
		await expect(
			cache.get({ key: "banner", state: request() }),
		).resolves.toBeNull();
	});

	test("doesn't save a section when content changed while it rendered", async () => {
		const state = request();
		await cache.get({ key: "footer", state });
		tokens["content-documents"] = "2";
		await cache.set({
			key: "footer",
			value: "<footer></footer>",
			seconds: null,
			tags: [],
			state,
		});
		await expect(
			cache.get({ key: "footer", state: request() }),
		).resolves.toBeNull();
	});

	test("doesn't save an older render when another request missed the same section after a change", async () => {
		const first = request();
		const second = request();
		await cache.get({ key: "header", state: first });
		tokens["content-documents"] = "3";
		await cache.get({ key: "header", state: second });

		await cache.set({
			key: "header",
			value: "<header>old</header>",
			seconds: null,
			tags: [],
			state: first,
		});
		await expect(
			cache.get({ key: "header", state: request() }),
		).resolves.toBeNull();

		await cache.set({
			key: "header",
			value: "<header>new</header>",
			seconds: null,
			tags: [],
			state: second,
		});
		await expect(cache.get({ key: "header", state: request() })).resolves.toBe(
			"<header>new</header>",
		);
	});

	test("reads each tag's token once per request, however many sections a page has", async () => {
		const state = request();
		getCacheTagTokens.mockClear();
		await cache.get({ key: "hero", state });
		await cache.get({ key: "aside", state });
		expect(getCacheTagTokens).toHaveBeenCalledTimes(1);
	});

	test("bounds how long a section stays stored, keeping a shorter `for`", async () => {
		await save("hero", "<h1></h1>", []);
		const state = request();
		await cache.get({ key: "promo", state });
		await cache.set({
			key: "promo",
			value: "<p></p>",
			seconds: 300,
			tags: [],
			state,
		});

		expect(lifetimes.get("@lucidcms/site:fragment:hero")).toBe(
			DEFAULT_STORE_LIFETIME_SECONDS,
		);
		expect(lifetimes.get("@lucidcms/site:fragment:promo")).toBe(300);
	});
});
