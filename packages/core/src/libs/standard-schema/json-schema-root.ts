import isPlainObject from "../../utils/helpers/is-plain-object.js";

/** Keywords that can sit beside a root reference without constraining the value. */
const rootKeywords = new Set([
	"$ref",
	"$defs",
	"$schema",
	"$comment",
	"title",
	"description",
	"examples",
	"default",
	"deprecated",
	"readOnly",
	"writeOnly",
]);

/**
 * Follows a root `$ref`, such as the `#/$defs/Name` that named schemas use, to the schema it
 * points at. Decodes `~1`/`~0` in each pointer token, and the URI fragment when the raw name
 * isn't found. Returns the schema itself when it has no local root reference, or when other
 * keywords beside the reference also constrain it.
 */
const jsonSchemaRoot = (jsonSchema: Record<string, unknown>): unknown => {
	const ref = jsonSchema.$ref;
	if (
		typeof ref !== "string" ||
		!ref.startsWith("#") ||
		Object.keys(jsonSchema).some((key) => !rootKeywords.has(key))
	) {
		return jsonSchema;
	}

	const fragment = ref.slice(1);
	let decoded = fragment;
	try {
		decoded = decodeURIComponent(fragment);
	} catch {
		//* The raw name is still tried
	}

	//* Zod writes metadata IDs into the reference without escaping them, so the raw name comes first
	for (const pointer of new Set([fragment, decoded])) {
		let node: unknown = jsonSchema;
		for (const token of pointer.split("/").slice(1)) {
			const key = token.replaceAll("~1", "/").replaceAll("~0", "~");
			node =
				isPlainObject(node) && Object.hasOwn(node, key) ? node[key] : undefined;
		}
		if (node !== undefined) return node;
	}

	return undefined;
};

export default jsonSchemaRoot;
