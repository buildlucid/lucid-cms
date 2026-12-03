import { expect, test } from "vitest";
import z from "zod";
import toStrictSchema from "./strict-schema.js";

const strict = (schema: z.ZodType) =>
	toStrictSchema(z.toJSONSchema(schema, { io: "input" }));

test("requires every property, lets optional ones be null and closes each object", () => {
	const { schema, problem } = strict(
		z.object({
			title: z.string(),
			tags: z.array(z.object({ label: z.string().optional() })).optional(),
		}),
	);

	expect(problem).toBeUndefined();
	expect(schema).toMatchObject({
		required: ["title", "tags"],
		additionalProperties: false,
		properties: {
			title: { type: "string" },
			tags: {
				anyOf: [
					{
						type: "array",
						items: {
							required: ["label"],
							additionalProperties: false,
							properties: {
								label: { anyOf: [{ type: "string" }, { type: "null" }] },
							},
						},
					},
					{ type: "null" },
				],
			},
		},
	});
});

test("turns limits strict output refuses into guidance in the description", () => {
	const { schema } = strict(
		z.object({
			title: z.string().max(60).describe("The page title."),
			count: z.int().min(1),
			email: z.email(),
			sku: z.string().startsWith("SKU-").endsWith("-X"),
			account: z
				.string()
				.regex(/^acct-/)
				.max(40),
		}),
	);

	expect(schema.properties).toEqual({
		title: { type: "string", description: "The page title. (maxLength: 60)" },
		count: { type: "integer", description: "(minimum: 1)" },
		//* a format says what its own pattern would
		email: { type: "string", description: '(format: "email")' },
		//* several patterns are not an intersection
		sku: {
			type: "string",
			description: '(pattern: "^SKU-.*", pattern: ".*-X$")',
		},
		account: {
			type: "string",
			description: '(maxLength: 40, pattern: "^acct-")',
		},
	});
});

test("keeps shared definitions, and reports what strict output cannot express", () => {
	const tag = z.object({ label: z.string() }).meta({ id: "tag" });
	const shared = strict(z.object({ first: tag, second: tag }));
	expect(shared.problem).toBeUndefined();
	expect(shared.schema).toMatchObject({
		properties: { first: { $ref: "#/$defs/tag" } },
		$defs: { tag: { required: ["label"], additionalProperties: false } },
	});

	expect(strict(z.record(z.string(), z.number())).problem).toBe("records");
	expect(strict(z.tuple([z.string(), z.number()])).problem).toBe("tuples");
	//* Zod merges intersecting objects into one, so only the rest are refused
	expect(
		strict(z.object({ a: z.string() }).and(z.object({ b: z.string() })))
			.problem,
	).toBeUndefined();
	expect(strict(z.string().min(2).and(z.string().max(5))).problem).toBe(
		"intersections",
	);
});
