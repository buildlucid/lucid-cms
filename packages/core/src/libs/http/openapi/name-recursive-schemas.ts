import type { OpenAPIV3_1 } from "openapi-types";
import renameComponents from "./rename-components.js";
import shortHash from "./short-hash.js";

type Resolved = {
	schema: OpenAPIV3_1.SchemaObject;
	components: OpenAPIV3_1.ComponentsObject | undefined;
};

/** Temporary names for recursive schemas and self-referencing roots. */
const generatedName = /^(?:__schema\d+|Root\d*)$/;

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
		generated.map(([name]) => [
			name,
			`Recursive${shortHash(`${name}:${scope}`)}`,
		]),
	);

	return renameComponents(resolved, names);
};

export default nameRecursiveSchemas;
