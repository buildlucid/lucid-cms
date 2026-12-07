import type { StandardSchemaWithJson } from "./types.js";

/**
 * Exports input or output as draft 2020-12 JSON Schema.
 * @throws If the library cannot export the schema.
 */
const toJsonSchema = (
	schema: StandardSchemaWithJson,
	side: "input" | "output",
) => schema["~standard"].jsonSchema[side]({ target: "draft-2020-12" });

export default toJsonSchema;
