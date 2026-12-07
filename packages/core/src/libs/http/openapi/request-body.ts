import type { DescribeRouteOptions } from "hono-openapi";
import type { StandardSchemaV1 } from "../../standard-schema/types.js";
import inputJsonSchema from "./input-json-schema.js";
import schema from "./schema.js";

/**
 * Documents JSON input. The body is optional if its schema accepts `{}`, the value Hono
 * validates when the body is absent.
 */
const requestBody = (value: StandardSchemaV1) => {
	const json = inputJsonSchema(value);

	return {
		required:
			json.type !== "object" ||
			(Array.isArray(json.required) && json.required.length > 0),
		content: {
			"application/json": {
				schema: schema(value),
			},
		},
	} satisfies DescribeRouteOptions["requestBody"];
};

export default requestBody;
