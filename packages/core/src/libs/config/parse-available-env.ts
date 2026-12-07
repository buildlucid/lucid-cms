import z from "zod";
import isPlainObject from "../../utils/helpers/is-plain-object.js";
import type { EnvironmentVariables } from "../runtime/types.js";
import type { StandardSchemaV1 } from "../standard-schema/types.js";
import validateSchemaSync from "../standard-schema/validate-schema-sync.js";

/**
 * Applies env defaults and coercion for Node config reads that may lack runtime secrets.
 * @remarks Zod objects parse each field independently. Other schemas keep raw values if sync
 * validation fails or returns a non-object.
 */
const parseAvailableEnv = (
	env: Record<string, unknown> | undefined,
	schema: StandardSchemaV1 | undefined,
): EnvironmentVariables | undefined => {
	if (!schema) return env;
	if (!(schema instanceof z.ZodObject)) {
		const result = validateSchemaSync(schema, env ?? {});
		return result && !result.issues && isPlainObject(result.value)
			? { ...env, ...result.value }
			: env;
	}

	const parsed: Record<string, unknown> = { ...env };
	for (const [key, field] of Object.entries(schema.shape)) {
		const result = field.safeParse(env?.[key]);
		if (result.success) parsed[key] = result.data;
	}

	return parsed;
};

export default parseAvailableEnv;
