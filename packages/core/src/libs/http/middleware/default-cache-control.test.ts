import { Hono } from "hono";
import { expect, test } from "vitest";
import defaultCacheControl from "./default-cache-control.js";

const app = new Hono()
	.use(defaultCacheControl)
	.get("/api", (c) => c.json({ ok: true }))
	.get("/cdn", (c) => {
		c.header("Cache-Control", "public, max-age=300");
		return c.text("ok");
	})
	.get("/error", () => {
		throw new Error("Failed");
	})
	.onError((_error, c) => c.text("Failed", 500));

test.each([
	["/api", "private, no-store"],
	["/cdn", "public, max-age=300"],
	["/error", "private, no-store"],
	["/missing", "private, no-store"],
])("%s answers %s", async (path, expected) => {
	const res = await app.request(path);
	expect(res.headers.get("Cache-Control")).toBe(expected);
});
