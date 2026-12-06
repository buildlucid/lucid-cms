import type { ServiceContext } from "@lucidcms/core/types";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const workers = vi.hoisted(() => ({
	cache: {
		purge: vi.fn<
			(options: { tags: string[] }) => Promise<{
				success: boolean;
				errors: Array<{ code: number; message: string }>;
			}>
		>(),
	},
	waitUntil: vi.fn<(promise: Promise<unknown>) => void>(),
}));
vi.mock("cloudflare:workers", () => workers);

const { default: workersCache } = await import("./workers-cache.js");

//* Workers Cache reads nothing from the context
const context = {} as ServiceContext;

beforeEach(() => {
	vi.useFakeTimers();
	workers.cache.purge.mockResolvedValue({ success: true, errors: [] });
});
afterEach(() => {
	vi.useRealTimers();
	vi.clearAllMocks();
});

test("tags responses for Workers Cache and keeps them for the policy's lifetime", () => {
	expect(
		workersCache.headers(context, {
			ttlSeconds: 86_400,
			tags: ["content-media"],
		}),
	).toEqual({
		"Cloudflare-CDN-Cache-Control": "public, max-age=86400",
		"Cache-Tag": "lucid:content-media",
		"Lucid-Shared-Cache": expect.any(String),
	});
});

test("purges tags again once responses already being sent have finished", async () => {
	await workersCache.purge(context, { tags: ["content-media"] });

	expect(workers.cache.purge).toHaveBeenCalledExactlyOnceWith({
		tags: ["lucid:content-media"],
	});
	const repeat = workers.waitUntil.mock.calls[0]?.[0];
	await vi.advanceTimersByTimeAsync(10_000);
	await repeat;
	expect(workers.cache.purge).toHaveBeenCalledTimes(2);
});

test("throws when Workers Cache refuses a purge, still trying it again later", async () => {
	workers.cache.purge.mockResolvedValue({
		success: false,
		errors: [{ code: 429, message: "Rate limited" }],
	});

	await expect(
		workersCache.purge(context, { tags: ["content-media"] }),
	).rejects.toThrow("Rate limited");
	workers.cache.purge.mockResolvedValue({ success: true, errors: [] });
	const repeat = workers.waitUntil.mock.calls[0]?.[0];
	await vi.advanceTimersByTimeAsync(10_000);
	await repeat;

	expect(workers.cache.purge).toHaveBeenCalledTimes(2);
	expect(workers.cache.purge).toHaveBeenLastCalledWith({
		tags: ["lucid:content-media"],
	});
});
