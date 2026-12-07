import { expect, test } from "vitest";
import z from "zod";
import type { StandardSchemaWithJson } from "../../standard-schema/types.js";
import parameters from "./parameters.js";

test("documents parameters that reference definitions as accepting any value", () => {
	const query: StandardSchemaWithJson = {
		"~standard": {
			version: 1,
			vendor: "test",
			validate: (value) => ({ value }),
			jsonSchema: {
				input: () => ({
					type: "object",
					properties: {
						limit: { type: "string" },
						tag: { $ref: "#/$defs/Tag" },
					},
					$defs: { Tag: { type: "string" } },
				}),
				output: () => ({}),
			},
		},
	};

	expect(parameters({ query })).toEqual([
		expect.objectContaining({ name: "limit", schema: { type: "string" } }),
		expect.objectContaining({ name: "tag", schema: {} }),
	]);
});

test('documents a literal "$ref" value as itself', () => {
	expect(parameters({ query: z.object({ sort: z.literal("$ref") }) })).toEqual([
		expect.objectContaining({
			name: "sort",
			schema: { type: "string", const: "$ref" },
		}),
	]);
});

test("documents malformed property schemas and required lists as optional any value", () => {
	const query: StandardSchemaWithJson = {
		"~standard": {
			version: 1,
			vendor: "test",
			validate: (value) => ({ value }),
			jsonSchema: {
				input: () => ({
					type: "object",
					properties: { q: null },
					required: {},
				}),
				output: () => ({}),
			},
		},
	};

	expect(parameters({ query })).toEqual([
		expect.objectContaining({ name: "q", required: false, schema: {} }),
	]);
});
