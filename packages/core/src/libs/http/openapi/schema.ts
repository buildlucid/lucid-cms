import { resolver } from "hono-openapi";
import z, { type core } from "zod";
import type { StandardSchemaV1 } from "../../standard-schema/types.js";
import components from "./components.js";
import nameRecursiveSchemas from "./name-recursive-schemas.js";
import standardJsonOpenApi from "./standard-json-openapi.js";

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

/**
 * Documents a schema from any Standard Schema library. Zod schemas get Lucid's component names
 * and date formats. Other libraries are documented from their Standard JSON Schema export.
 */
const schema = (value: StandardSchemaV1) => {
	const isZod = value instanceof z.core.$ZodType;
	const resolved = resolver(
		value,
		isZod ? { options: { override, unrepresentable: "any" } } : undefined,
	);

	return {
		...resolved,
		toOpenAPISchema: async (
			...args: Parameters<typeof resolved.toOpenAPISchema>
		) =>
			isZod
				? nameRecursiveSchemas(await resolved.toOpenAPISchema(...args))
				: standardJsonOpenApi(value, args[1]),
	};
};

export default schema;
