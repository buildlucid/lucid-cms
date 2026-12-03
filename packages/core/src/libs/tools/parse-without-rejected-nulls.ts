import type { z } from "zod";
import isPlainObject from "../../utils/helpers/is-plain-object.js";

const parentAt = (value: unknown, path: PropertyKey[]) =>
	path.slice(0, -1).reduce<unknown>((current, segment) => {
		if (Array.isArray(current) && typeof segment === "number") {
			return current[segment];
		}
		return isPlainObject(current) ? current[segment] : undefined;
	}, value);

/** Finds rejected null properties. Examines only union options with no other validation errors. */
const rejectedNulls = (
	input: unknown,
	issues: z.core.$ZodIssue[],
	base: PropertyKey[] = [],
): PropertyKey[][] | undefined => {
	const paths: PropertyKey[][] = [];
	for (const issue of issues) {
		const path = [...base, ...issue.path];
		const key = path.at(-1);
		const parent = parentAt(input, path);

		if (isPlainObject(parent) && key !== undefined && parent[key] === null) {
			paths.push(path);
		} else if (issue.code === "invalid_union") {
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

/** Retries validation after removing rejected null properties from a copy of the model response. */
const parseWithoutRejectedNulls = async <Schema extends z.ZodType>(
	schema: Schema,
	input: unknown,
) => {
	const parsed = await schema.safeParseAsync(input);
	if (parsed.success) return parsed;

	//* Check each issue independently so other errors remain for validation.
	const nulls = parsed.error.issues.flatMap(
		(issue) => rejectedNulls(input, [issue]) ?? [],
	);
	if (nulls.length === 0) return parsed;

	const cleaned = structuredClone(input);
	for (const path of nulls) {
		const key = path.at(-1);
		const parent = parentAt(cleaned, path);
		if (isPlainObject(parent) && key !== undefined) delete parent[key];
	}

	return schema.safeParseAsync(cleaned);
};

export default parseWithoutRejectedNulls;
