import { expect, test } from "vitest";
import type { StandardSchemaWithJson } from "../../standard-schema/types.js";
import standardJsonOpenApi from "./standard-json-openapi.js";

const withJsonSchema = (
	jsonSchema: Record<string, unknown>,
): StandardSchemaWithJson => ({
	"~standard": {
		version: 1,
		vendor: "test",
		validate: (value) => ({ value }),
		jsonSchema: { input: () => jsonSchema, output: () => jsonSchema },
	},
});

test("converts definitions with names that aren't valid component names", () => {
	const { schema, components } = standardJsonOpenApi(
		withJsonSchema({
			$ref: "#/$defs/Review:Input",
			$defs: { "Review:Input": { type: "string" } },
		}),
	);

	expect(schema.$ref).toMatch(
		/^#\/components\/schemas\/Review_Input_[0-9a-f]{8}$/,
	);
	expect(Object.values(components.schemas ?? {})).toEqual([{ type: "string" }]);
});

test("documents references the converter can't follow as accepting any value", () => {
	const unsupported = [
		{ $dynamicRef: "#node", $defs: { node: { type: "string" } } },
		{
			type: "object",
			properties: {
				name: { $ref: "#/$defs/Item" },
				count: {
					$ref: "#/$defs/Item",
					$defs: { Item: { type: "integer" } },
				},
			},
			$defs: { Item: { type: "string" } },
		},
		{
			type: "object",
			properties: {
				name: { type: "string", ref: "Shared" },
				count: { type: "integer", ref: "Shared" },
			},
		},
		{
			$ref: "#/$defs/Wrapper/properties/value",
			$defs: {
				Wrapper: { type: "object", properties: { value: { type: "string" } } },
			},
		},
		{ $ref: "#/$defs/Missing" },
	];

	for (const jsonSchema of unsupported) {
		expect(standardJsonOpenApi(withJsonSchema(jsonSchema))).toEqual({
			schema: {},
			components: {},
		});
	}
});
