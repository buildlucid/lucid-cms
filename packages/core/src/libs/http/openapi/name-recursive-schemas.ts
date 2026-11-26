import type { OpenAPIV3_1 } from "openapi-types";

type Resolved = {
	schema: OpenAPIV3_1.SchemaObject;
	components: OpenAPIV3_1.ComponentsObject | undefined;
};

/** Temporary names for recursive schemas and self-referencing roots. */
const generatedName = /^(?:__schema\d+|Root\d*)$/;
const prefix = "#/components/schemas/";

/** A short FNV-1a hash, so the same definitions get the same names in every operation. */
const hash = (value: string) => {
	let result = 0x811c9dc5;
	for (let index = 0; index < value.length; index++) {
		result = Math.imul(result ^ value.charCodeAt(index), 0x01000193);
	}
	return (result >>> 0).toString(16).padStart(8, "0");
};

/** Rewrites `$ref` values found in `refs`, leaving property names and literal values alone. */
const renameRefs = <T>(value: T, refs: Map<string, string>): T => {
	if (Array.isArray(value)) {
		return value.map((item) => renameRefs(item, refs)) as T;
	}
	if (typeof value !== "object" || value === null) return value;

	return Object.fromEntries(
		Object.entries(value).map(([key, child]) => [
			key,
			key === "$ref" && typeof child === "string"
				? (refs.get(child) ?? child)
				: renameRefs(child, refs),
		]),
	) as T;
};

/**
 * Gives generated components stable names across routes. Hashes all generated definitions
 * together because they can reference one another.
 */
const nameRecursiveSchemas = (resolved: Resolved): Resolved => {
	const schemas = resolved.components?.schemas ?? {};
	const generated = Object.entries(schemas).filter(([name]) =>
		generatedName.test(name),
	);
	if (generated.length === 0) return resolved;

	const scope = JSON.stringify(generated);
	const names = new Map(
		generated.map(([name]) => [name, `Recursive${hash(`${name}:${scope}`)}`]),
	);
	const refs = new Map(
		[...names].map(([name, unique]) => [prefix + name, prefix + unique]),
	);

	return {
		schema: renameRefs(resolved.schema, refs),
		components: {
			...resolved.components,
			schemas: Object.fromEntries(
				Object.entries(schemas).map(([name, definition]) => [
					names.get(name) ?? name,
					renameRefs(definition, refs),
				]),
			),
		},
	};
};

export default nameRecursiveSchemas;
