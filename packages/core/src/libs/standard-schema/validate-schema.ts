import z from "zod";
import type { StandardSchemaV1 } from "./types.js";

/**
 * Validates against any Standard Schema, including async checks.
 * @remarks Parses Zod directly so its sync-first adapter does not repeat refinements.
 */
const validateSchema = async <Output>(
	schema: StandardSchemaV1<unknown, Output>,
	value: unknown,
): Promise<StandardSchemaV1.Result<Output>> => {
	if (schema instanceof z.core.$ZodType) {
		const parsed = await z.safeParseAsync(schema, value);
		//* Keep the output type inferred from Standard Schema.
		return parsed.success
			? { value: parsed.data as Output }
			: { issues: parsed.error.issues };
	}

	return schema["~standard"].validate(value);
};

export default validateSchema;
