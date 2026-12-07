import isPlainObject from "../../utils/helpers/is-plain-object.js";
import issueCode from "../standard-schema/issue-code.js";
import issuePath from "../standard-schema/issue-path.js";
import type { StandardSchemaV1 } from "../standard-schema/types.js";
import validateSchema from "../standard-schema/validate-schema.js";

const parentAt = (value: unknown, path: PropertyKey[]) =>
	path.slice(0, -1).reduce<unknown>((current, segment) => {
		if (Array.isArray(current) && typeof segment === "number") {
			return current[segment];
		}
		return isPlainObject(current) ? current[segment] : undefined;
	}, value);

/** Zod's `invalid_union` collects issues by option. */
const isUnionIssue = (
	issue: StandardSchemaV1.Issue,
): issue is StandardSchemaV1.Issue & {
	errors: StandardSchemaV1.Issue[][];
} =>
	issueCode(issue) === "invalid_union" &&
	"errors" in issue &&
	Array.isArray(issue.errors);

/** Finds rejected null properties. Examines only union options with no other validation errors. */
const rejectedNulls = (
	input: unknown,
	issues: readonly StandardSchemaV1.Issue[],
	base: PropertyKey[] = [],
): PropertyKey[][] | undefined => {
	const paths: PropertyKey[][] = [];
	for (const issue of issues) {
		const path = [...base, ...issuePath(issue)];
		const key = path.at(-1);
		const parent = parentAt(input, path);

		if (isPlainObject(parent) && key !== undefined && parent[key] === null) {
			paths.push(path);
		} else if (isUnionIssue(issue)) {
			const fitting = issue.errors.flatMap((option) => {
				const nulls = rejectedNulls(input, option, path);
				return nulls ? [nulls] : [];
			});
			if (fitting.length === 0) return undefined;

			paths.push(...fitting.flat());
		} else {
			return undefined;
		}
	}
	return paths;
};

/**
 * Retries validation on a copy with rejected null properties removed.
 * @remarks Uses Zod's union issues to find rejected nulls inside union options.
 */
const parseWithoutRejectedNulls = async <Output>(
	schema: StandardSchemaV1<unknown, Output>,
	input: unknown,
): Promise<StandardSchemaV1.Result<Output>> => {
	const parsed = await validateSchema(schema, input);
	if (!parsed.issues) return parsed;

	//* Check each issue independently so other errors remain for validation.
	const nulls = parsed.issues.flatMap(
		(issue) => rejectedNulls(input, [issue]) ?? [],
	);
	if (nulls.length === 0) return parsed;

	const cleaned = structuredClone(input);
	for (const path of nulls) {
		const key = path.at(-1);
		const parent = parentAt(cleaned, path);
		if (isPlainObject(parent) && key !== undefined) delete parent[key];
	}

	return validateSchema(schema, cleaned);
};

export default parseWithoutRejectedNulls;
