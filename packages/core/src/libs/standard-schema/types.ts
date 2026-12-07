import type {
	StandardJSONSchemaV1,
	StandardSchemaV1,
} from "@standard-schema/spec";

export type { StandardSchemaV1 };

/**
 * Standard Schema with JSON Schema export for tools and generated objects. Supports Zod 4.2+ and
 * ArkType 2.1.28+. Wrap Valibot with `toStandardJsonSchema()` from `@valibot/to-json-schema`.
 */
export type StandardSchemaWithJson<Input = unknown, Output = Input> = {
	readonly "~standard": StandardSchemaV1.Props<Input, Output> &
		StandardJSONSchemaV1.Props<Input, Output>;
};
