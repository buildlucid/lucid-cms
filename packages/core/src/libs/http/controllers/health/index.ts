import { createFactory } from "hono/factory";
import z from "zod";
import type { LucidHonoContext } from "../../../../types/hono.js";
import openApi from "../../openapi/index.js";

const factory = createFactory();

const healthController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description:
			"Checks the CMS can reach its database. Responds 200 when it can and 503 when it can't, for uptime monitors and load balancers.",
		tags: ["health"],
		summary: "Health Check",
		responses: {
			200: {
				description: "The CMS can reach its database.",
				content: {
					"application/json": {
						schema: openApi.schema(z.object({ status: z.literal("ok") })),
					},
				},
			},
			503: {
				description: "The CMS can't reach its database.",
				content: {
					"application/json": {
						schema: openApi.schema(
							z.object({ status: z.literal("unhealthy") }),
						),
					},
				},
			},
		},
	})),
	async (c: LucidHonoContext) => {
		c.header("Cache-Control", "no-store");

		try {
			await c
				.get("db")
				.kysely.selectNoFrom((eb) => eb.val(1).as("health"))
				.executeTakeFirstOrThrow();

			c.status(200);
			return c.json({
				status: "ok",
			});
		} catch {
			c.status(503);
			return c.json({
				status: "unhealthy",
			});
		}
	},
);

export default healthController;
