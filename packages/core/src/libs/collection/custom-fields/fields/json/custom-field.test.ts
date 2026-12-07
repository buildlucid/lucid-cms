import { expect, test } from "vitest";
import z from "zod";
import { validateField } from "../../../../../services/documents-bricks/checks/check-validate-bricks-fields.js";
import { copy } from "../../../../i18n/index.js";
import defineCollection from "../../../define-collection.js";
import field from "../../../definitions/fields/field.js";
import { getFieldSetState } from "../../../definitions/fields/index.js";
import CustomFieldSchema from "../../schema.js";
import JsonCustomField from "./custom-field.js";

// -----------------------------------------------
// Validation
const JsonCollection = defineCollection({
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
		field.json("standard_json"),
		field.json("required_json", {
			validation: {
				required: true,
			},
		}),
		field.json("zod_json", {
			validation: {
				schema: z.object({
					key: z.string(),
					value: z.string(),
				}),
			},
		}),
	],
});

test("successfully validate field - json", async () => {
	// Standard
	const standardValidate = validateField({
		field: {
			key: "standard_json",
			type: "json",
			value: {
				key: "value",
			},
		},
		// oxlint-disable-next-line typescript/no-non-null-assertion
		instance: getFieldSetState(JsonCollection).fields.get("standard_json")!,
		validationData: {
			media: [],
			user: [],
			relation: [],
		},
		meta: {
			localized: JsonCollection.getData.localized,
			defaultLocale: "en",
		},
	});
	expect(standardValidate).length(0);

	const standardEmptyValidate = validateField({
		field: {
			key: "standard_json",
			type: "json",
			value: "",
		},
		// oxlint-disable-next-line typescript/no-non-null-assertion
		instance: getFieldSetState(JsonCollection).fields.get("standard_json")!,
		validationData: {
			media: [],
			user: [],
			relation: [],
		},
		meta: {
			localized: JsonCollection.getData.localized,
			defaultLocale: "en",
		},
	});
	expect(standardEmptyValidate).length(0);

	// Required
	const requiredValidate = validateField({
		field: {
			key: "required_json",
			type: "json",
			value: {
				key: "value",
			},
		},
		// oxlint-disable-next-line typescript/no-non-null-assertion
		instance: getFieldSetState(JsonCollection).fields.get("required_json")!,
		validationData: {
			media: [],
			user: [],
			relation: [],
		},
		meta: {
			localized: JsonCollection.getData.localized,
			defaultLocale: "en",
		},
	});
	expect(requiredValidate).length(0);

	// Zod
	const zodValidate = validateField({
		field: {
			key: "zod_json",
			type: "json",
			value: {
				key: "value",
				value: "value",
			},
		},
		// oxlint-disable-next-line typescript/no-non-null-assertion
		instance: getFieldSetState(JsonCollection).fields.get("zod_json")!,
		validationData: {
			media: [],
			user: [],
			relation: [],
		},
		meta: {
			localized: JsonCollection.getData.localized,
			defaultLocale: "en",
		},
	});
	expect(zodValidate).length(0);
});

test("fail to validate field - json", async () => {
	// Standard
	const standardValidate = validateField({
		field: {
			key: "standard_json",
			type: "json",
			value: "invalid json",
		},
		// oxlint-disable-next-line typescript/no-non-null-assertion
		instance: getFieldSetState(JsonCollection).fields.get("standard_json")!,
		validationData: {
			media: [],
			user: [],
			relation: [],
		},
		meta: {
			localized: JsonCollection.getData.localized,
			defaultLocale: "en",
		},
	});
	expect(standardValidate).toEqual([
		{
			key: "standard_json",
			localeCode: null,
			message: copy.literal("Invalid input: expected record, received string"),
		},
	]);

	// Required
	const requiredValidate = validateField({
		field: {
			key: "required_json",
			type: "json",
			value: undefined,
		},
		// oxlint-disable-next-line typescript/no-non-null-assertion
		instance: getFieldSetState(JsonCollection).fields.get("required_json")!,
		validationData: {
			media: [],
			user: [],
			relation: [],
		},
		meta: {
			localized: JsonCollection.getData.localized,
			defaultLocale: "en",
		},
	});
	expect(requiredValidate).toEqual([
		{
			key: "required_json",
			localeCode: null,
			message: copy("server:core.fields.validation.required"),
		},
	]);

	// Zod
	const zodValidate = validateField({
		field: {
			key: "zod_json",
			type: "json",
			value: {
				key: "value",
				value: true, // not a string
			},
		},
		// oxlint-disable-next-line typescript/no-non-null-assertion
		instance: getFieldSetState(JsonCollection).fields.get("zod_json")!,
		validationData: {
			media: [],
			user: [],
			relation: [],
		},
		meta: {
			localized: JsonCollection.getData.localized,
			defaultLocale: "en",
		},
	});
	expect(zodValidate).toEqual([
		{
			key: "zod_json",
			localeCode: null,
			message: copy.literal(
				"Invalid input: expected string, received boolean → at value",
			),
		},
	]);
});

test("normalizes empty json values to null", async () => {
	const field = new JsonCustomField("field");

	expect(field.config.default).toBeNull();
	expect(field.normalizeInputValue("")).toBeNull();
	expect(field.normalizeInputValue("   ")).toBeNull();
	expect(field.formatResponseValue(null)).toBeNull();
});

// -----------------------------------------------
// Custom field config
test("custom field config passes schema validation", async () => {
	const field = new JsonCustomField("field", {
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
		default: {
			hello: "world",
		},
		ui: {
			hidden: false,
			disabled: false,
		},
		validation: {
			required: true,
			schema: z.object({
				hello: z.string(),
			}),
		},
	});
	const res = await CustomFieldSchema.safeParseAsync(field.config);
	expect(res.success).toBe(true);
});
