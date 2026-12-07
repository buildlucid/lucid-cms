import type { OpenAPIV3_1 } from "openapi-types";
import z from "zod";
import isPlainObject from "../../../utils/helpers/is-plain-object.js";
import isStandardSchemaWithJson from "../../standard-schema/is-standard-schema-with-json.js";
import jsonSchemaRoot from "../../standard-schema/json-schema-root.js";
import toJsonSchema from "../../standard-schema/to-json-schema.js";
import type { StandardSchemaV1 } from "../../standard-schema/types.js";

/**
 * Drops schema IDs to keep schemas inline and avoid unresolved `$defs` references.
 */
class InlineRegistry extends z.core.$ZodRegistry<z.core.GlobalMeta> {
	override get<S extends z.core.$ZodType>(schema: S) {
		const meta = z.globalRegistry.get(schema);
		if (!meta) return undefined;

		const { id: _id, ...inline } = meta;
		return inline;
	}
}

/**
 * Input JSON Schema for documenting parameters and request bodies. Zod schemas convert inline,
 * without IDs. Other libraries use their Standard JSON Schema export with a root `$ref` followed,
 * and schemas without one are documented as accepting any value.
 */
const inputJsonSchema = (value: StandardSchemaV1): OpenAPIV3_1.SchemaObject => {
	if (value instanceof z.core.$ZodType) {
		return z.toJSONSchema(value, {
			io: "input",
			unrepresentable: "any",
			metadata: new InlineRegistry(),
		}) as OpenAPIV3_1.SchemaObject;
	}
	if (!isStandardSchemaWithJson(value)) return {};

	try {
		const root = jsonSchemaRoot(toJsonSchema(value, "input"));
		//* Standard JSON Schema targets draft 2020-12, which OpenAPI 3.1 schemas follow
		return isPlainObject(root) ? (root as OpenAPIV3_1.SchemaObject) : {};
	} catch {
		return {};
	}
};

export default inputJsonSchema;
