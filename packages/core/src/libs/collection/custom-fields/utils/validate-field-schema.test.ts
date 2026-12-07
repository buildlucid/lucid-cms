import { expect, expectTypeOf, test } from "vitest";
import z from "zod";
import type { StandardSchemaV1 } from "../../../standard-schema/types.js";
import type { FieldOptions } from "../types.js";
import validateFieldSchema from "./validate-field-schema.js";

test("configured schemas validate scalar and structured values without replacing them", () => {
	expect(validateFieldSchema("Hello", z.string().min(2), "title")).toEqual({
		valid: true,
	});
	expect(validateFieldSchema("H", z.string().min(2), "title").valid).toBe(
		false,
	);
	expect(
		validateFieldSchema(
			{ title: "Hello", tags: ["news", "cms"] },
			z.object({ tags: z.array(z.string()), title: z.string() }),
			"title",
		),
	).toEqual({ valid: true });
	expect(
		validateFieldSchema(
			{ title: "Hello", other: true },
			z.looseObject({ title: z.string() }),
			"title",
		),
	).toEqual({ valid: true });
});

test("schemas from other libraries validate the same way, with issue paths in the message", () => {
	const schema: StandardSchemaV1<string> = {
		"~standard": {
			version: 1,
			vendor: "example",
			validate: (value) =>
				typeof value === "string" && value.length >= 2
					? { value }
					: {
							issues: [{ message: "Too short", path: [{ key: "items" }, 0] }],
						},
		},
	};

	expect(validateFieldSchema("Hello", schema, "title")).toEqual({
		valid: true,
	});
	expect(validateFieldSchema("H", schema, "title")).toMatchObject({
		valid: false,
		message: { value: "Too short → at items.0" },
	});
});

test("schemas that validate asynchronously are refused", () => {
	const schema = z.string().refine(async (value) => value.length > 1);

	expect(() => validateFieldSchema("Hello", schema, "title")).toThrow(
		'The validation schema for field "title" validates asynchronously',
	);
});

test.each([
	{
		value: "hello",
		schema: z.string().transform((value) => value.toUpperCase()),
	},
	{ value: " hello ", schema: z.string().trim() },
	{ value: "12", schema: z.coerce.number() },
	{ value: {}, schema: z.object({ title: z.string().default("Hello") }) },
	{
		value: { title: "Hello", other: true },
		schema: z.object({ title: z.string() }),
	},
])("configured schemas cannot change a value: %j", ({ value, schema }) => {
	expect(() => validateFieldSchema(value, schema, "title")).toThrow(
		'Validation for field "title" changed its value',
	);
});

test("field schemas accept only compatible input and output types", () => {
	type NumberSchema = NonNullable<
		NonNullable<FieldOptions<"number">["validation"]>["schema"]
	>;
	type TextSchema = NonNullable<
		NonNullable<FieldOptions<"text">["validation"]>["schema"]
	>;
	expectTypeOf(z.number().min(2)).toMatchTypeOf<NumberSchema>();
	expectTypeOf(z.string()).not.toMatchTypeOf<NumberSchema>();
	expectTypeOf(z.string().transform(Number)).not.toMatchTypeOf<TextSchema>();
});
