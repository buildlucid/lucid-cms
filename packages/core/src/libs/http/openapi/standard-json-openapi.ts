import { convertToOpenAPISchema } from "@standard-community/standard-openapi/convert";
import type { SchemaDirection } from "hono-openapi";
import type { OpenAPIV3_1 } from "openapi-types";
import isStandardSchemaWithJson from "../../standard-schema/is-standard-schema-with-json.js";
import toJsonSchema from "../../standard-schema/to-json-schema.js";
import type { StandardSchemaV1 } from "../../standard-schema/types.js";
import isConvertibleJsonSchema from "./is-convertible-json-schema.js";
import uniqueComponentNames from "./unique-component-names.js";

/**
 * Documents a schema from its Standard JSON Schema export, moving `$defs` into uniquely named
 * components. Schemas without an export, or with references the converter can't follow, are
 * documented as accepting any value, so one route can't break or mislead the document.
 */
const standardJsonOpenApi = (
	value: StandardSchemaV1,
	direction: SchemaDirection = "input",
): {
	schema: OpenAPIV3_1.SchemaObject;
	components: OpenAPIV3_1.ComponentsObject;
} => {
	if (!isStandardSchemaWithJson(value)) return { schema: {}, components: {} };

	try {
		const jsonSchema = toJsonSchema(value, direction);
		if (!isConvertibleJsonSchema(jsonSchema)) {
			return { schema: {}, components: {} };
		}

		const components: OpenAPIV3_1.ComponentsObject = {};
		const schema = convertToOpenAPISchema(
			//* The converter is typed for draft 07, but reads 2020-12 `$defs` too
			jsonSchema as Parameters<typeof convertToOpenAPISchema>[0],
			{ components },
		);

		return (
			//* A root `$ref` is a valid schema in OpenAPI 3.1
			uniqueComponentNames({
				schema: schema as OpenAPIV3_1.SchemaObject,
				components,
			}) ?? { schema: {}, components: {} }
		);
	} catch {
		return { schema: {}, components: {} };
	}
};

export default standardJsonOpenApi;
