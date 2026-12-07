import type { StandardSchemaV1 } from "./types.js";
import validateSchema from "./validate-schema.js";

/** Validates every item of an array, with each item's index at the start of its issue paths. */
const validateSchemaArray = async <Output>(
	schema: StandardSchemaV1<unknown, Output>,
	values: readonly unknown[],
): Promise<StandardSchemaV1.Result<Output[]>> => {
	const results = await Promise.all(
		values.map((value) => validateSchema(schema, value)),
	);
	const output: Output[] = [];
	const issues: StandardSchemaV1.Issue[] = [];
	let failed = false;
	for (const [index, result] of results.entries()) {
		if (result.issues) {
			//* A schema can fail without giving any issues
			failed = true;
			issues.push(
				...result.issues.map((issue) => ({
					...issue,
					path: [index, ...(issue.path ?? [])],
				})),
			);
		} else {
			output.push(result.value);
		}
	}

	return failed ? { issues } : { value: output };
};

export default validateSchemaArray;
