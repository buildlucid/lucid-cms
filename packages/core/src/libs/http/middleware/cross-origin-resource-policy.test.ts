import { Hono } from "hono";
import { expect, test } from "vitest";
import crossOriginResourcePolicy from "./cross-origin-resource-policy.js";

const app = (policy: boolean | string) =>
	new Hono()
		.use(crossOriginResourcePolicy(policy))
		.get("/api", (c) => c.text("ok"))
		.get("/cdn", (c) => {
			c.header("Cross-Origin-Resource-Policy", "cross-origin");
			return c.text("ok");
		});

test.each([
	[true, "/api", "same-origin"],
	["same-site", "/api", "same-site"],
	[false, "/api", null],
	[true, "/cdn", "cross-origin"],
])("with %s, %s answers %s", async (policy, path, expected) => {
	const res = await app(policy).request(path);
	expect(res.headers.get("Cross-Origin-Resource-Policy")).toBe(expected);
});
