import z from "zod";
import isStandardSchemaWithJson from "../../../standard-schema/is-standard-schema-with-json.js";
import type { StandardSchemaWithJson } from "../../../standard-schema/types.js";
import { generationInputSchema } from "../schema.js";

export const inputSchema = generationInputSchema.extend({
	/** Schema for the generated value, from any library with Standard JSON Schema support. */
	schema: z.custom<StandardSchemaWithJson>(isStandardSchemaWithJson, {
		message:
			"Provide a schema with Standard JSON Schema support, such as one from Zod or ArkType",
	}),
});

export const outputSchema = z.object({
	model: z.string(),
	object: z.unknown(),
});
