import type { OpenAPIV3_1 } from "openapi-types";
import renameRefs from "./rename-refs.js";

const prefix = "#/components/schemas/";

/** Renames schema components and every reference to them. Components missing from `names` keep their name. */
const renameComponents = (
	resolved: {
		schema: OpenAPIV3_1.SchemaObject;
		components?: OpenAPIV3_1.ComponentsObject;
	},
	names: ReadonlyMap<string, string>,
) => {
	const refs = new Map(
		[...names].map(([name, renamed]) => [prefix + name, prefix + renamed]),
	);

	return {
		schema: renameRefs(resolved.schema, refs),
		components: {
			...resolved.components,
			schemas: Object.fromEntries(
				Object.entries(resolved.components?.schemas ?? {}).map(
					([name, definition]) => [
						names.get(name) ?? name,
						renameRefs(definition, refs),
					],
				),
			),
		},
	};
};

export default renameComponents;
