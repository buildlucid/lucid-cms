import { expect, test } from "vitest";
import z from "zod";
import { validateField } from "../../../../../services/documents-bricks/checks/check-validate-bricks-fields.js";
import { copy } from "../../../../i18n/index.js";
import defineCollection from "../../../define-collection.js";
import field from "../../../definitions/fields/field.js";
import { getFieldSetState } from "../../../definitions/fields/index.js";
import CustomFieldSchema from "../../schema.js";
import TextareaCustomField from "./custom-field.js";

// -----------------------------------------------
// Validation
const TextareaCollection = defineCollection({
	key: "collection",
	mode: "multiple",
	details: {
		labels: {
			singular: copy("admin:tests.collections.collection.singularName", {
				defaultMessage: "Test",
			}),
			plural: copy("admin:tests.collections.collection.name", {
				defaultMessage: "Test",
			}),
		},
	},
	localized: true,
	fields: [
		field.textarea("standard_textarea"),
		field.textarea("required_textarea", {
			validation: {
				required: true,
			},
		}),
		field.textarea("min_length_textarea", {
			validation: {
				schema: z.string().min(5),
			},
		}),
	],
});

test("successfully validate field - textarea", async () => {
	// Standard
	const standardValidate = validateField({
		field: {
			key: "standard_textarea",
			type: "textarea",
			value: "Standard textarea",
		},
		instance:
			// oxlint-disable-next-line typescript/no-non-null-assertion -- This field is registered in the test fixture.
			getFieldSetState(TextareaCollection).fields.get("standard_textarea")!,
		validationData: {
			media: [],
			user: [],
			relation: [],
		},
		meta: {
			localized: TextareaCollection.getData.localized,
			defaultLocale: "en",
		},
	});
	expect(standardValidate).length(0);

	// Required
	const requiredValidate = validateField({
		field: {
			key: "required_textarea",
			type: "textarea",
			value: "Required textarea",
		},
		instance:
			// oxlint-disable-next-line typescript/no-non-null-assertion -- This field is registered in the test fixture.
			getFieldSetState(TextareaCollection).fields.get("required_textarea")!,
		validationData: {
			media: [],
			user: [],
			relation: [],
		},
		meta: {
			localized: TextareaCollection.getData.localized,
			defaultLocale: "en",
		},
	});
	expect(requiredValidate).length(0);

	// Min length
	const minLengthValidate = validateField({
		field: {
			key: "min_length_textarea",
			type: "textarea",
			value: "Min length textarea",
		},
		// oxlint-disable-next-line typescript/no-non-null-assertion
		instance: getFieldSetState(TextareaCollection).fields.get(
			"min_length_textarea",
		)!,
		validationData: {
			media: [],
			user: [],
			relation: [],
		},
		meta: {
			localized: TextareaCollection.getData.localized,
			defaultLocale: "en",
		},
	});
	expect(minLengthValidate).length(0);
});

test("fail to validate field - textarea", async () => {
	// Standard
	const standardValidate = validateField({
		field: {
			key: "standard_textarea",
			type: "textarea",
			value: 100,
		},
		instance:
			// oxlint-disable-next-line typescript/no-non-null-assertion -- This field is registered in the test fixture.
			getFieldSetState(TextareaCollection).fields.get("standard_textarea")!,
		validationData: {
			media: [],
			user: [],
			relation: [],
		},
		meta: {
			localized: TextareaCollection.getData.localized,
			defaultLocale: "en",
		},
	});
	expect(standardValidate).toEqual([
		{
			key: "standard_textarea",
			localeCode: "en",
			message: copy.literal("Invalid input: expected string, received number"),
		},
	]);

	// Required
	const requiredValidate = validateField({
		field: {
			key: "required_textarea",
			type: "textarea",
			value: undefined,
		},
		instance:
			// oxlint-disable-next-line typescript/no-non-null-assertion -- This field is registered in the test fixture.
			getFieldSetState(TextareaCollection).fields.get("required_textarea")!,
		validationData: {
			media: [],
			user: [],
			relation: [],
		},
		meta: {
			localized: TextareaCollection.getData.localized,
			defaultLocale: "en",
		},
	});
	expect(requiredValidate).toEqual([
		{
			key: "required_textarea",
			localeCode: "en",
			message: copy("server:core.fields.validation.required"),
		},
	]);

	// Min length
	const minLengthValidate = validateField({
		field: {
			key: "min_length_textarea",
			type: "textarea",
			value: "1",
		},
		// oxlint-disable-next-line typescript/no-non-null-assertion
		instance: getFieldSetState(TextareaCollection).fields.get(
			"min_length_textarea",
		)!,
		validationData: {
			media: [],
			user: [],
			relation: [],
		},
		meta: {
			localized: TextareaCollection.getData.localized,
			defaultLocale: "en",
		},
	});
	expect(minLengthValidate).toEqual([
		{
			key: "min_length_textarea",
			localeCode: "en",
			message: copy.literal(
				"Too small: expected string to have >=5 characters",
			),
		},
	]);
});

// -----------------------------------------------
// Custom field config
test("custom field config passes schema validation", async () => {
	const field = new TextareaCustomField("field", {
		details: {
			label: copy("admin:tests.fields.field.label", {
				defaultMessage: "title",
			}),
			description: copy("admin:tests.fields.field.summary", {
				defaultMessage: "description",
			}),
			placeholder: copy("admin:tests.fields.field.placeholder", {
				defaultMessage: "placeholder",
			}),
		},
		localized: true,
		default: "",
		ui: {
			hidden: false,
			disabled: false,
		},
		validation: {
			required: true,
			schema: z.string().min(5),
		},
	});

	const res = await CustomFieldSchema.safeParseAsync(field.config);
	expect(res.success).toBe(true);
});
