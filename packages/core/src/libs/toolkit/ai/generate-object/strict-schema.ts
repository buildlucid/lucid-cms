import constants from "../../../../constants/constants.js";
import isPlainObject from "../../../../utils/helpers/is-plain-object.js";
import allowOptionalNulls from "../../../tools/allow-optional-nulls.js";

type JsonSchema = Record<string, unknown>;

/** Unsupported strict-schema features. */
export type StrictSchemaProblem =
	| "records"
	| "intersections"
	| "tuples"
	| "recursion"
	| "length";

/** Limits sent as model guidance and enforced by the original schema. */
const hintKeywords = [
	"minLength",
	"maxLength",
	"format",
	"pattern",
	"minimum",
	"maximum",
	"exclusiveMinimum",
	"exclusiveMaximum",
	"multipleOf",
	"minItems",
	"maxItems",
	"uniqueItems",
	"default",
] as const;

const droppedKeywords = new Set<string>([
	...hintKeywords,
	"$schema",
	"examples",
	"additionalProperties",
]);

/** Zod formats whose accompanying patterns hold the actual constraint. */
const patternFormats = new Set<unknown>([
	"starts_with",
	"ends_with",
	"includes",
	"lowercase",
	"uppercase",
]);

/** Extracts string patterns Zod combines with `allOf`. */
const patternsOf = (allOf: unknown) => {
	if (!Array.isArray(allOf)) return undefined;

	const patterns = allOf.flatMap((member) =>
		isPlainObject(member) &&
		Object.keys(member).length === 1 &&
		typeof member.pattern === "string"
			? [member.pattern]
			: [],
	);
	return patterns.length === allOf.length ? patterns : undefined;
};

/** Collects constraint hints, omitting type defaults. */
const hintsOf = (schema: JsonSchema, patterns: string[]) => {
	const labelsPattern = patternFormats.has(schema.format);

	return hintKeywords.flatMap((keyword) => {
		const value = schema[keyword];
		if (keyword === "pattern") {
			//* any other format's own pattern repeats what the format says
			if (
				schema.format !== undefined &&
				!labelsPattern &&
				patterns.length === 0
			) {
				return [];
			}

			return [...(typeof value === "string" ? [value] : []), ...patterns].map(
				(pattern) => `pattern: ${JSON.stringify(pattern)}`,
			);
		}
		if (
			value === undefined ||
			//* Zod bounds every integer to the safe range
			value === Number.MIN_SAFE_INTEGER ||
			value === Number.MAX_SAFE_INTEGER ||
			(keyword === "format" && labelsPattern)
		) {
			return [];
		}
		return [`${keyword}: ${JSON.stringify(value)}`];
	});
};

/**
 * Prepares JSON Schema for strict output. Requires every property, permits null for optional fields,
 * disallows extra keys and turns limits into guidance. Returns the first unsupported feature.
 */
const toStrictSchema = (
	source: JsonSchema,
): { schema: JsonSchema; problem?: StrictSchemaProblem } => {
	const problems = new Set<StrictSchemaProblem>();

	const strictValue = (value: unknown) =>
		isPlainObject(value) ? strict(value) : value;
	const strict = (node: JsonSchema): JsonSchema => {
		const patterns = patternsOf(node.allOf);
		if (node.$ref === "#") problems.add("recursion");
		if ("allOf" in node && !patterns) problems.add("intersections");
		if ("prefixItems" in node) problems.add("tuples");
		if (
			isPlainObject(node.additionalProperties) ||
			"propertyNames" in node ||
			"patternProperties" in node
		) {
			problems.add("records");
		}

		const result: JsonSchema = {};
		for (const [key, value] of Object.entries(node)) {
			if (droppedKeywords.has(key) || (key === "allOf" && patterns)) continue;

			if ((key === "properties" || key === "$defs") && isPlainObject(value)) {
				result[key] = Object.fromEntries(
					Object.entries(value).map(([name, child]) => [
						name,
						strictValue(child),
					]),
				);
			} else if ((key === "anyOf" || key === "oneOf") && Array.isArray(value)) {
				result.anyOf = value.map(strictValue);
			} else if (key === "items") {
				result.items = strictValue(value);
			} else {
				result[key] = value;
			}
		}

		if (isPlainObject(result.properties)) {
			result.required = Object.keys(result.properties);
			result.additionalProperties = false;
		}

		const hints = hintsOf(node, patterns ?? []);
		if (hints.length > 0) {
			result.description = [node.description, `(${hints.join(", ")})`]
				.filter(Boolean)
				.join(" ");
		}

		return result;
	};

	const schema = strict(allowOptionalNulls(source));
	if (
		JSON.stringify(schema).length > constants.customGeneration.maxSchemaLength
	) {
		problems.add("length");
	}

	return { schema, problem: [...problems][0] };
};

export default toStrictSchema;
