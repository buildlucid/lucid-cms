import type { StandardSchemaV1 } from "../../../standard-schema/types.js";
import type { FieldConfig, FieldTypes } from "../types.js";

/**
 * Checks if the custom field config property has a runtime config object.
 */
export const hasRuntimeConfig = (
	config: FieldConfig<FieldTypes>,
): config is FieldConfig<FieldTypes> & {
	localized?: boolean;
	default?: unknown;
} => {
	return (
		typeof config === "object" &&
		config !== null &&
		("localized" in config || "default" in config)
	);
};

/**
 * Checks if the custom field config property has a validation config object.
 */
export const hasValidationConfig = (
	config: FieldConfig<FieldTypes>,
): config is FieldConfig<FieldTypes> & {
	validation?: {
		required?: boolean;
		schema?: StandardSchemaV1;
	};
} => {
	return (
		typeof config === "object" && config !== null && "validation" in config
	);
};

export const hasSchemaValidation = (
	validation: unknown,
): validation is {
	schema?: StandardSchemaV1;
} => {
	return (
		typeof validation === "object" &&
		validation !== null &&
		"schema" in validation
	);
};
