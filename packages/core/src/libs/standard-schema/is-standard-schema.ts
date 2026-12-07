import type { StandardSchemaV1 } from "./types.js";

/** Recognizes object schemas and callable schemas such as ArkType's. */
const isStandardSchema = (value: unknown): value is StandardSchemaV1 => {
	if (
		(typeof value !== "object" && typeof value !== "function") ||
		value === null ||
		!("~standard" in value)
	) {
		return false;
	}

	const props: unknown = value["~standard"];
	return (
		typeof props === "object" &&
		props !== null &&
		"validate" in props &&
		typeof props.validate === "function"
	);
};

export default isStandardSchema;
