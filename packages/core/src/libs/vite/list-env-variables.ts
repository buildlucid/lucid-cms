import z from "zod";
import isPlainObject from "../../utils/helpers/is-plain-object.js";
import isStandardSchemaWithJson from "../standard-schema/is-standard-schema-with-json.js";
import toJsonSchema from "../standard-schema/to-json-schema.js";
import type { StandardSchemaV1 } from "../standard-schema/types.js";

/** Finds the object schema that declares the variables, through pipes such as `.transform()` and `z.preprocess()`. */
const findEnvObject = (schema: z.core.$ZodType): z.ZodObject | undefined => {
	if (schema instanceof z.ZodObject) return schema;
	if (schema instanceof z.ZodPipe) {
		return findEnvObject(schema.in) ?? findEnvObject(schema.out);
	}
	return undefined;
};

/** Lists env names and required flags from Zod fields or a Standard input JSON Schema. */
const listEnvVariables = (schema: StandardSchemaV1 | undefined) => {
	if (schema instanceof z.core.$ZodType) {
		const object = findEnvObject(schema);
		if (!object) return [];
		return Object.entries(object.shape).map(([name, field]) => ({
			name,
			required: !z.safeParse(field, undefined).success,
		}));
	}
	if (!isStandardSchemaWithJson(schema)) return [];

	let jsonSchema: Record<string, unknown>;
	try {
		jsonSchema = toJsonSchema(schema, "input");
	} catch {
		return [];
	}
	if (!isPlainObject(jsonSchema.properties)) return [];

	const required = Array.isArray(jsonSchema.required)
		? jsonSchema.required
		: [];
	return Object.keys(jsonSchema.properties).map((name) => ({
		name,
		required: required.includes(name),
	}));
};

export default listEnvVariables;
