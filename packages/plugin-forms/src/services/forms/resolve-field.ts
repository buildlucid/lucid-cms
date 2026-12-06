import { fieldWidths, uploads } from "../../constants.js";
import readAccept from "../../shared/read-accept.js";
import readNumber from "../../shared/read-number.js";
import readOptions from "../../shared/read-options.js";
import readText from "../../shared/read-text.js";
import type {
	FormField,
	FormFieldSettings,
	FormFieldTypeDefinition,
	FormFieldWidth,
} from "../../types.js";

const isWidth = (value: unknown): value is FormFieldWidth =>
	fieldWidths.some((width) => width === value);

/** A numeric setting, or null when it isn't a number. */
const readLimit = (settings: FormFieldSettings, key: string) =>
	readNumber(settings, key) ?? null;

/**
 * Builds a field from its type and the values given for it, in code or by an editor, filling in
 * what was left out, dropping the shared settings its type goes without and reading what its
 * control uses from its settings.
 */
const resolveField = (
	type: FormFieldTypeDefinition,
	given: {
		key: string;
		label?: unknown;
		required?: unknown;
		width?: unknown;
		description?: unknown;
		placeholder?: unknown;
		default?: unknown;
		settings: FormFieldSettings;
	},
): FormField => {
	const without = type.without ?? [];
	const { settings } = given;
	const base = {
		type: type.key,
		key: given.key,
		label: readText(given.label) ?? given.key,
		required: !without.includes("required") && given.required === true,
		width:
			!without.includes("width") && isWidth(given.width) ? given.width : 12,
		description: without.includes("description")
			? null
			: readText(given.description),
		placeholder: without.includes("placeholder")
			? null
			: readText(given.placeholder),
		default: without.includes("default") ? null : readText(given.default),
		settings,
	};

	switch (type.control) {
		case "text":
		case "email":
		case "tel":
		case "url":
			return {
				...base,
				control: type.control,
				maxLength: readLimit(settings, "maxLength"),
			};
		case "textarea":
			return {
				...base,
				control: type.control,
				maxLength: readLimit(settings, "maxLength"),
				rows: readLimit(settings, "rows"),
			};
		case "number":
			return {
				...base,
				control: type.control,
				min: readLimit(settings, "min"),
				max: readLimit(settings, "max"),
				step: readLimit(settings, "step"),
			};
		case "select":
		case "radio":
		case "checkboxes":
			return { ...base, control: type.control, options: readOptions(settings) };
		case "file": {
			const maxSizeMb = readNumber(settings, "maxSizeMb");
			return {
				...base,
				control: type.control,
				accept: readAccept(settings),
				maxFiles: Math.max(
					1,
					readNumber(settings, "maxFiles") ?? uploads.maxFiles,
				),
				maxBytes:
					maxSizeMb === undefined || maxSizeMb <= 0
						? null
						: Math.floor(maxSizeMb * uploads.bytesPerMb),
			};
		}
		default:
			return { ...base, control: type.control };
	}
};

export default resolveField;
