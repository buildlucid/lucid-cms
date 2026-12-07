import type z from "zod";
import type { StandardSchemaV1 } from "../libs/standard-schema/types.js";

export type { FieldInputSchema } from "../schemas/collection-fields.js";

/** Schemas for Lucid's own controllers, whose list queries also have a formatted form. */
export type ControllerSchema = {
	query: {
		string: z.ZodType | undefined;
		formatted: z.ZodType | undefined;
	};
	params: z.ZodType | undefined;
	body: z.ZodType | undefined;
	response: z.ZodType | undefined;
};

/**
 * Request schemas accepted by route factories, from any Standard Schema library. Handler input is
 * inferred from the body, params and query schemas. The OpenAPI document needs a schema it can
 * export as JSON Schema, such as Zod 4.2+, ArkType or Valibot wrapped with `toStandardJsonSchema()`.
 */
export type RouteSchema = {
	/** Validate the URL query. Values arrive as strings, so coerce numbers and booleans, eg. `z.coerce.number()`. */
	query?: StandardSchemaV1 | undefined;
	/** Validate path parameters. */
	params?: StandardSchemaV1 | undefined;
	/** Validate the JSON request body. */
	body?: StandardSchemaV1 | undefined;
	/** Response schema available for route documentation. */
	response?: StandardSchemaV1 | undefined;
};
