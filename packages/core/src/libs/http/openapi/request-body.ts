import type { DescribeRouteOptions } from "hono-openapi";
import z, { type ZodType } from "zod";
import schema from "./schema.js";

/**
 * Documents JSON input. The body is optional if its schema accepts `{}`, the value Hono
 * validates when the body is absent.
 */
const requestBody = (value: ZodType) => {
	const json = z.toJSONSchema(value, { io: "input", unrepresentable: "any" });

	return {
		required: json.type !== "object" || (json.required?.length ?? 0) > 0,
		content: {
			"application/json": {
				schema: schema(value),
			},
		},
	} satisfies DescribeRouteOptions["requestBody"];
};

export default requestBody;
