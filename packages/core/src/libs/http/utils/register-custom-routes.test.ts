import { Hono } from "hono";
import { describe, expect, test, vi } from "vitest";
import type { LucidHonoGeneric } from "../../../types/hono.js";
import { LucidError } from "../../../utils/errors/index.js";
import isPlainObject from "../../../utils/helpers/is-plain-object.js";
import type { StandardSchemaV1 } from "../../standard-schema/types.js";
import defineContentApiRoute from "../define-content-api-route.js";
import defineRoute from "../define-route.js";
import type { LucidRouteHandler } from "../types.js";
import registerCustomRoutes from "./register-custom-routes.js";

vi.mock("./create-service-context.js", () => ({
	default: () => ({
		config: { plugins: [], url: "http://localhost:6543" },
		request: { url: "http://localhost:6543" },
	}),
}));

const runtimeContext = {
	runtime: "test",
	compiled: false,
	buildModule: null,
	getConnectionInfo: () => ({}),
};

describe("registerCustomRoutes", () => {
	test("uses order to register a specific route before a catch-all", async () => {
		const app = new Hono<LucidHonoGeneric>();
		registerCustomRoutes(app, [
			defineRoute({
				method: "get",
				path: "/*",
				order: 10,
				handler: ({ hono }) => hono.text("fallback"),
			}),
			defineRoute({
				method: "get",
				path: "/specific",
				handler: ({ hono }) => hono.text("specific"),
			}),
		]);
		expect(await (await app.request("/specific")).text()).toBe("specific");
		expect(await (await app.request("/elsewhere")).text()).toBe("fallback");
	});

	test("mounts public content routes beneath the content endpoint", async () => {
		const app = new Hono<LucidHonoGeneric>();
		registerCustomRoutes(app, [
			defineContentApiRoute({
				method: "get",
				path: "/hello",
				access: { type: "public" },
				handler: ({ hono }) => hono.json({ message: "hello" }),
			}),
		]);

		const response = await app.request("/api/v1/content/e/hello");

		expect(response.status).toBe(200);
		expect(await response.json()).toEqual({ message: "hello" });
	});

	test("authenticates protected content routes before their handler", async () => {
		const handler = vi.fn<LucidRouteHandler<undefined>>(({ hono }) =>
			hono.text("protected"),
		);
		const app = new Hono<LucidHonoGeneric>();
		let caughtError: Error | undefined;
		app.use("*", async (hono, next) => {
			hono.set("runtimeContext", runtimeContext);
			await next();
		});
		app.onError((error, hono) => {
			caughtError = error;
			return hono.text("unauthorized", 401);
		});
		registerCustomRoutes(app, [
			defineContentApiRoute({
				method: "get",
				path: "/protected",
				access: { type: "authenticated" },
				handler,
			}),
		]);

		const response = await app.request("/api/v1/content/e/protected");

		expect(response.status).toBe(401);
		expect(caughtError).toBeInstanceOf(LucidError);
		expect(handler).not.toHaveBeenCalled();
	});

	test("rejects a content route that shadows an existing route", () => {
		const app = new Hono<LucidHonoGeneric>();
		app.get("/api/v1/content/e/hello", (hono) => hono.text("core"));

		expect(() =>
			registerCustomRoutes(app, [
				defineContentApiRoute({
					method: "get",
					path: "/hello",
					access: { type: "public" },
					handler: ({ hono }) => hono.text("custom"),
				}),
			]),
		).toThrow(LucidError);
	});

	test("checks configured content-route collisions before registering routes", () => {
		const app = new Hono<LucidHonoGeneric>();

		expect(() =>
			registerCustomRoutes(app, [
				defineContentApiRoute({
					method: "get",
					path: "/hello",
					access: { type: "public" },
					handler: ({ hono }) => hono.text("content"),
				}),
				defineRoute({
					method: "get",
					path: "/api/v1/content/e/hello",
					handler: ({ hono }) => hono.text("custom"),
				}),
			]),
		).toThrow('Route "GET /api/v1/content/e/hello" is already registered.');
		expect(app.routes).toHaveLength(0);
	});

	test.each([
		["/documents/:collectionKey", "/documents/:slug"],
		["/documents/:collectionKey{[a-z]+}", "/documents/:slug{[a-z]+}"],
	] as const)(
		"rejects equivalent parameterized routes: %s",
		(existing, custom) => {
			const app = new Hono<LucidHonoGeneric>();
			app.get(`/api/v1/content/e${existing}`, (hono) => hono.text("core"));
			const originalRouteCount = app.routes.length;

			expect(() =>
				registerCustomRoutes(app, [
					defineContentApiRoute({
						method: "get",
						path: "/new-route",
						access: { type: "public" },
						handler: ({ hono }) => hono.text("new"),
					}),
					defineContentApiRoute({
						method: "get",
						path: custom,
						access: { type: "public" },
						handler: ({ hono }) => hono.text("custom"),
					}),
				]),
			).toThrow("is already registered");
			expect(app.routes).toHaveLength(originalRouteCount);
		},
	);

	test("preserves distinct parameter constraints when checking collisions", async () => {
		const app = new Hono<LucidHonoGeneric>();
		registerCustomRoutes(app, [
			defineContentApiRoute({
				method: "get",
				path: "/lookup/:id{[0-9]+}",
				access: { type: "public" },
				handler: ({ hono }) => hono.text("numeric"),
			}),
			defineContentApiRoute({
				method: "get",
				path: "/lookup/:slug{[a-z]+}",
				access: { type: "public" },
				handler: ({ hono }) => hono.text("slug"),
			}),
		]);

		expect(
			await (await app.request("/api/v1/content/e/lookup/123")).text(),
		).toBe("numeric");
		expect(
			await (await app.request("/api/v1/content/e/lookup/pages")).text(),
		).toBe("slug");
	});

	test("validates input with schemas from any Standard Schema library", async () => {
		const body: StandardSchemaV1<unknown, { name: string }> = {
			"~standard": {
				version: 1,
				vendor: "test",
				validate: (value) =>
					isPlainObject(value) && typeof value.name === "string"
						? { value: { name: value.name } }
						: { issues: [{ message: "Name is required", path: ["name"] }] },
			},
		};
		const app = new Hono<LucidHonoGeneric>();
		let caughtError: unknown;
		app.onError((error, hono) => {
			caughtError = error;
			return hono.text("invalid", 400);
		});
		registerCustomRoutes(app, [
			defineRoute({
				method: "post",
				path: "/greet",
				schema: { body },
				handler: ({ hono, input }) => hono.text(`hello ${input.body.name}`),
			}),
		]);
		const post = (json: unknown) =>
			app.request("/greet", {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify(json),
			});

		expect(await (await post({ name: "Ada" })).text()).toBe("hello Ada");
		expect((await post({})).status).toBe(400);
		expect(caughtError).toBeInstanceOf(LucidError);
		expect(
			caughtError instanceof LucidError && caughtError.error.issues,
		).toEqual([{ message: "Name is required", path: ["name"] }]);
	});
});
