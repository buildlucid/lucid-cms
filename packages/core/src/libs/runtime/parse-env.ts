import LucidError from "../../utils/errors/lucid-error.js";
import isPlainObject from "../../utils/helpers/is-plain-object.js";
import describeIssues from "../standard-schema/describe-issues.js";
import type { StandardSchemaV1 } from "../standard-schema/types.js";
import validateSchemaSync from "../standard-schema/validate-schema-sync.js";
import type { EnvironmentVariables } from "./types.js";

/** Parses raw environment values while preserving platform bindings. */
const parseEnv = (
	env: Record<string, unknown> | undefined,
	schema: StandardSchemaV1 | undefined,
): EnvironmentVariables | undefined => {
	if (!schema) return env;
	const result = validateSchemaSync(schema, env ?? {});
	if (!result) {
		throw new LucidError({
			message:
				"The env schema validates asynchronously, which isn't supported. Use a schema without async checks.",
		});
	}
	if (result.issues) {
		throw new LucidError({
			message: `The environment variables don't match the env schema. ${describeIssues(result.issues)}`,
		});
	}
	if (!isPlainObject(result.value)) {
		throw new LucidError({
			message: "The env schema must return an object.",
		});
	}
	return { ...env, ...result.value };
};

export default parseEnv;
