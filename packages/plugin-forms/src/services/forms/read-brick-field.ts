import { brickFields, FIELD_BRICK_PREFIX } from "../../constants.js";
import isFieldKey from "../../shared/is-field-key.js";
import type { FormField, FormFieldTypeDefinition } from "../../types.js";
import resolveField from "./resolve-field.js";

/**
 * Reads the field a builder brick describes. Null for bricks of field types the config no longer
 * has, and for ones without a usable key, unless `fallbackKey` stands in for it.
 */
const readBrickField = (
	fieldTypes: Map<string, FormFieldTypeDefinition>,
	brick: { key: string; fields: Record<string, unknown> },
	fallbackKey?: string,
): FormField | null => {
	const type = fieldTypes.get(brick.key.slice(FIELD_BRICK_PREFIX.length));
	if (!type || !brick.key.startsWith(FIELD_BRICK_PREFIX)) return null;

	const {
		[brickFields.label]: label,
		[brickFields.key]: given,
		[brickFields.required]: required,
		[brickFields.width]: width,
		[brickFields.description]: description,
		[brickFields.placeholder]: placeholder,
		[brickFields.default]: defaultValue,
		...settings
	} = brick.fields;
	//* editors' stray spaces are dropped
	const trimmed = typeof given === "string" ? given.trim() : "";
	const key = isFieldKey(trimmed) ? trimmed : fallbackKey;
	if (key === undefined) return null;

	return resolveField(type, {
		key,
		label,
		required,
		width: Number(width),
		description,
		placeholder,
		default: defaultValue,
		settings,
	});
};

export default readBrickField;
