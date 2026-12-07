import isStandardSchema from "./is-standard-schema.js";
import type { StandardSchemaWithJson } from "./types.js";

/** Checks for validation and JSON Schema export support. */
const isStandardSchemaWithJson = (
	value: unknown,
): value is StandardSchemaWithJson => {
	if (!isStandardSchema(value) || !("jsonSchema" in value["~standard"])) {
		return false;
	}

	const converter: unknown = value["~standard"].jsonSchema;
	return (
		typeof converter === "object" &&
		converter !== null &&
		"input" in converter &&
		"output" in converter &&
		typeof converter.input === "function" &&
		typeof converter.output === "function"
	);
};

export default isStandardSchemaWithJson;
