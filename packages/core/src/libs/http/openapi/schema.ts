import { resolver } from "hono-openapi";
import type { core, ZodType } from "zod";
import components from "./components.js";
import nameRecursiveSchemas from "./name-recursive-schemas.js";

type Override = NonNullable<core.ToJSONSchemaParams["override"]>;

/**
 * Assigns component refs and preserves date-time formatting from the default hono-openapi
 * override.
 */
const override: Override = ({ zodSchema, jsonSchema }) => {
	const ref = components.get(zodSchema);
	if (ref) jsonSchema.ref = ref;

	if (zodSchema._zod.def.type === "date") {
		jsonSchema.type = "string";
		jsonSchema.format = "date-time";
	}
};

const schema = (value: ZodType) => {
	const resolved = resolver(value, {
		options: { override, unrepresentable: "any" },
	});

	return {
		...resolved,
		toOpenAPISchema: async (
			...args: Parameters<typeof resolved.toOpenAPISchema>
		) => nameRecursiveSchemas(await resolved.toOpenAPISchema(...args)),
	};
};

export default schema;
