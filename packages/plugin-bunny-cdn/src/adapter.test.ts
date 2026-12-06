import type { ServiceContext } from "@lucidcms/core/types";
import { afterEach, expect, test, vi } from "vitest";
import bunnyCdnAdapter from "./adapter.js";

//* the adapter reads nothing from the context
const context = {} as ServiceContext;

const adapter = bunnyCdnAdapter({
	hostname: "media.example.com",
	pullZoneId: 42,
	apiKey: "account-key",
});

afterEach(() => {
	vi.unstubAllGlobals();
	vi.useRealTimers();
});

test("tags what the pull zone keeps and serves public media from its hostname", () => {
	expect(adapter.url).toBe("https://media.example.com");
	expect(
		adapter.cache.headers(context, {
			ttlSeconds: 300,
			tags: ["media", "media-7"],
		}),
	).toEqual({ "CDN-Tag": ": lucid-media lucid-media-7 :" });
});

test("purges each tag as a whole word with its own request, again shortly after, and throws when Bunny refuses", async () => {
	vi.useFakeTimers();
	const fetch = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
	vi.stubGlobal("fetch", fetch);

	await adapter.cache.purge(context, { tags: ["media-7", "media-9"] });

	expect(fetch).toHaveBeenCalledTimes(2);
	await vi.advanceTimersByTimeAsync(10_000);
	expect(fetch).toHaveBeenCalledTimes(4);
	expect(fetch.mock.calls[0]?.[0]).toBe(
		"https://api.bunny.net/pullzone/42/purgeCache",
	);
	expect(JSON.parse(fetch.mock.calls[0]?.[1].body)).toEqual({
		CacheTag: "* lucid-media-7 *",
	});
	expect(fetch.mock.calls[0]?.[1].headers.AccessKey).toBe("account-key");

	fetch.mockResolvedValueOnce(new Response(null, { status: 401 }));
	await expect(
		adapter.cache.purge(context, { tags: ["media-7"] }),
	).rejects.toThrow();
});

test("purges the whole pull zone in one request when there are too many tags", async () => {
	vi.useFakeTimers();
	const fetch = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
	vi.stubGlobal("fetch", fetch);

	await adapter.cache.purge(context, {
		tags: ["1", "2", "3", "4", "5", "6"].map((id) => `media-${id}`),
	});

	expect(fetch).toHaveBeenCalledOnce();
	expect(JSON.parse(fetch.mock.calls[0]?.[1].body)).toEqual({});
});
