import { expect, test } from "vitest";
import keepOutOfSharedCache from "./keep-out-of-shared-cache.js";
import {
	getSharedCacheMark,
	SHARED_CACHE_MARK_HEADER,
} from "./shared-cache-mark.js";

const HEADER = "Cloudflare-CDN-Cache-Control";

test("keeps GET responses out of Workers Cache unless Lucid marked them for it", () => {
	const get = new Request("https://cms.example.com/api/v1/media");

	const unmarked = keepOutOfSharedCache(get, new Response("{}"));
	const shared = keepOutOfSharedCache(
		get,
		new Response("{}", {
			headers: {
				[HEADER]: "public, max-age=60",
				[SHARED_CACHE_MARK_HEADER]: getSharedCacheMark(),
			},
		}),
	);
	//* marked by Lucid, then replaced by an extension that made it private
	const replaced = keepOutOfSharedCache(
		get,
		new Response("{}", {
			headers: {
				[HEADER]: "public, max-age=60",
				[SHARED_CACHE_MARK_HEADER]: getSharedCacheMark(),
				"Cache-Control": "private, no-store",
			},
		}),
	);
	//* cache headers Lucid didn't set, such as ones passed on from an upstream fetch
	const forwarded = keepOutOfSharedCache(
		get,
		new Response("{}", {
			headers: {
				"CDN-Cache-Control": "public, max-age=3600",
				"Cache-Tag": "lucid:content-media",
				[SHARED_CACHE_MARK_HEADER]: "guessed",
			},
		}),
	);
	//* responses from `Response.redirect` have immutable headers
	const redirect = keepOutOfSharedCache(
		get,
		Response.redirect("https://cms.example.com/admin", 302),
	);

	expect(unmarked.headers.get(HEADER)).toBe("no-store");
	expect(shared.headers.get(HEADER)).toBe("public, max-age=60");
	expect(shared.headers.has(SHARED_CACHE_MARK_HEADER)).toBe(false);
	expect(replaced.headers.get(HEADER)).toBe("no-store");
	expect(forwarded.headers.get(HEADER)).toBe("no-store");
	expect(redirect.status).toBe(302);
	expect(redirect.headers.get(HEADER)).toBe("no-store");
});

test("leaves responses to other methods alone, as Workers Cache only keeps GET and HEAD", () => {
	const response = keepOutOfSharedCache(
		new Request("https://cms.example.com/api/v1/media", { method: "POST" }),
		new Response("{}"),
	);

	expect(response.headers.has(HEADER)).toBe(false);
});
