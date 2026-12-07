import { copy, defineBrick, field } from "@lucidcms/core";
import type { ContentFieldNode } from "@lucidcms/core/types";
import z from "zod";
import {
	brickFields,
	FIELD_BRICK_PREFIX,
	fieldWidths,
} from "../../constants.js";
import isFieldKey from "../../shared/is-field-key.js";
import type { FormFieldTypeDefinition, FormFieldWidth } from "../../types.js";

const keySchema = z
	.string()
	.trim()
	.refine(
		isFieldKey,
		"Start with a letter, then use letters, numbers, hyphens and underscores. Keys like 'constructor' can't be used.",
	);

const widthLabels: Record<FormFieldWidth, string> = {
	12: "Full width",
	8: "Two thirds",
	6: "Half",
	4: "One third",
	3: "One quarter",
};

/** The collapsible's key, prefixed like the shared fields so a type's settings can't clash with it. */
const MORE_KEY = "fieldMore";

/**
 * Creates the builder brick editors add a field of this type with. What every field needs comes
 * first, then the type's own settings, then the optional extras, folded away when there are
 * several.
 */
const createFieldBrick = (type: FormFieldTypeDefinition) => {
	const without = type.without ?? [];

	const layout: ContentFieldNode[] = [];
	if (!without.includes("width")) {
		layout.push(
			field.select(brickFields.width, {
				details: { label: copy("admin:plugin.forms.brick.width.label") },
				options: fieldWidths.map((width) => ({
					label: copy(`admin:plugin.forms.brick.width.${width}`, {
						defaultMessage: widthLabels[width],
					}),
					value: String(width),
				})),
				default: "12",
				validation: { required: true },
				ui: { width: 6 },
			}),
		);
	}
	if (!without.includes("required")) {
		layout.push(
			field.checkbox(brickFields.required, {
				details: { label: copy("admin:plugin.forms.brick.required.label") },
				ui: { width: 6 },
			}),
		);
	}

	const hasPlaceholder = !without.includes("placeholder");
	const hasDefault = !without.includes("default");
	//* a pair sits side by side, and one alone takes the row
	const hintWidth = hasPlaceholder && hasDefault ? 6 : 12;
	const extras: ContentFieldNode[] = [];
	if (hasPlaceholder) {
		extras.push(
			field.text(brickFields.placeholder, {
				details: { label: copy("admin:plugin.forms.brick.placeholder.label") },
				localized: true,
				ui: { width: hintWidth },
			}),
		);
	}
	if (hasDefault) {
		extras.push(
			field.text(brickFields.default, {
				details: { label: copy("admin:plugin.forms.brick.default.label") },
				localized: false,
				ui: { width: hintWidth },
			}),
		);
	}
	if (!without.includes("description")) {
		extras.push(
			field.text(brickFields.description, {
				details: {
					label: copy("admin:plugin.forms.brick.description.label"),
					description: copy("admin:plugin.forms.brick.description.description"),
				},
				localized: true,
			}),
		);
	}

	return defineBrick({
		key: `${FIELD_BRICK_PREFIX}${type.key}`,
		details: { label: type.label, description: type.description },
		fields: [
			field.text(brickFields.label, {
				details: { label: copy("admin:plugin.forms.brick.label.label") },
				localized: true,
				validation: { required: true },
				ui: { width: 6 },
			}),
			field.text(brickFields.key, {
				details: {
					label: copy("admin:plugin.forms.brick.key.label"),
					description: copy("admin:plugin.forms.brick.key.description"),
				},
				localized: false,
				validation: { required: true, schema: keySchema },
				ui: { width: 6 },
			}),
			...layout,
			...(type.settings ?? []),
			...(extras.length > 1
				? [
						field.collapsible(MORE_KEY, {
							//* inline, so the extras read beside the brick's other fields
							output: "inline",
							defaultOpen: false,
							details: { label: copy("admin:plugin.forms.brick.more.label") },
							fields: extras,
						}),
					]
				: extras),
		],
	});
};

export default createFieldBrick;
