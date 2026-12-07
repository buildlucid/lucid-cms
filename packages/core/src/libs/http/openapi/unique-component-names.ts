import type { OpenAPIV3_1 } from "openapi-types";
import renameComponents from "./rename-components.js";
import shortHash from "./short-hash.js";

type Resolved = {
	schema: OpenAPIV3_1.SchemaObject;
	components: OpenAPIV3_1.ComponentsObject;
};

/**
 * Renames converted components after the whole schema, so same-named definitions from different
 * routes can't replace one another, and makes the names valid for OpenAPI. Returns undefined if
 * two names become the same once made valid.
 */
const uniqueComponentNames = (resolved: Resolved): Resolved | undefined => {
	const suffix = shortHash(JSON.stringify(resolved));
	const names = new Map(
		Object.keys(resolved.components.schemas ?? {}).map((name) => [
			name,
			`${name.replace(/[^\w.-]/g, "_")}_${suffix}`,
		]),
	);
	if (new Set(names.values()).size !== names.size) return undefined;

	return renameComponents(resolved, names);
};

export default uniqueComponentNames;
