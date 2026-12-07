import isPlainObject from "../../../utils/helpers/is-plain-object.js";
import findSchemaKeywords from "./find-schema-keywords.js";
import referenceKeywords from "./reference-keywords.js";

/** Keywords the converter reads as references or component names. */
const keywords = new Set([...referenceKeywords, "$id", "$defs", "ref"]);

/**
 * Whether `convertToOpenAPISchema` converts a JSON Schema's references correctly. It only follows
 * `$ref` to the root or to a definition in the root `$defs`. It merges nested `$defs` and names
 * components after `ref` or `$id`, so a repeated name would point at the wrong schema.
 */
const isConvertibleJsonSchema = (
	jsonSchema: Record<string, unknown>,
): boolean => {
	const defs = isPlainObject(jsonSchema.$defs) ? jsonSchema.$defs : {};

	return findSchemaKeywords(jsonSchema, keywords).every(([keyword, value]) => {
		switch (keyword) {
			case "$defs":
				return value === jsonSchema.$defs;
			case "ref":
				//* A property named `ref` holds a schema, not a component name
				return typeof value !== "string";
			case "$ref":
				return (
					typeof value === "string" &&
					(value === "#" ||
						(/^#\/\$defs\/[^/~%]+$/.test(value) &&
							Object.hasOwn(defs, value.slice("#/$defs/".length))))
				);
			default:
				return false;
		}
	});
};

export default isConvertibleJsonSchema;
