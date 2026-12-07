import { describe, expect, it } from "vitest";
import z from "zod";
import type { StandardSchemaWithJson } from "../../standard-schema/types.js";
import responses from "./responses.js";

describe("OpenAPI responses", () => {
	it("places dataSchema under the response data property", async () => {
		const result = responses({ dataSchema: z.string() });
		const content = result[200];
		if (!content || "$ref" in content) throw new Error("Expected a response");

		const schema = content.content?.["application/json"]?.schema;
		if (!schema || !("toOpenAPISchema" in schema)) {
			throw new Error("Expected a resolver schema");
		}

		expect((await schema.toOpenAPISchema()).schema).toMatchObject({
			properties: { data: { type: "string" } },
			required: ["data"],
		});
	});
});

describe("OpenAPI responses from other libraries", () => {
	it("documents the data from its Standard JSON Schema and moves definitions into named components", async () => {
		const dataSchema: StandardSchemaWithJson = {
			"~standard": {
				version: 1,
				vendor: "test",
				validate: (value) => ({ value }),
				jsonSchema: {
					input: () => ({}),
					output: () => ({
						$schema: "https://json-schema.org/draft/2020-12/schema",
						type: "object",
						properties: { author: { $ref: "#/$defs/Author" } },
						required: ["author"],
						$defs: {
							Author: {
								type: "object",
								properties: { name: { type: "string" } },
							},
						},
					}),
				},
			},
		};
		const content = responses({ dataSchema, paginated: true })[200];
		if (!content || "$ref" in content) throw new Error("Expected a response");

		const schema = content.content?.["application/json"]?.schema;
		if (!schema || !("toOpenAPISchema" in schema)) {
			throw new Error("Expected a resolver schema");
		}
		const resolved = await schema.toOpenAPISchema(undefined, "output");

		expect(resolved.schema).toMatchObject({
			properties: {
				data: {
					properties: {
						author: {
							$ref: expect.stringMatching(
								/^#\/components\/schemas\/Author_[0-9a-f]{8}$/,
							),
						},
					},
				},
				pagination: { $ref: "#/components/schemas/Pagination" },
			},
			required: ["data", "pagination"],
		});
		expect(Object.keys(resolved.components?.schemas ?? {})).toEqual(
			expect.arrayContaining([
				expect.stringMatching(/^Author_[0-9a-f]{8}$/),
				"Pagination",
			]),
		);
	});
});

describe("OpenAPI streaming responses", () => {
	it("describes the event stream alongside a JSON response for when it doesn't stream", () => {
		const result = responses({
			stream: true,
			status: 202,
			dataSchema: z.object({}),
		});

		expect(result[200]).toMatchObject({
			content: { "text/event-stream": { schema: { type: "string" } } },
		});
		expect(result[202]).toMatchObject({
			content: { "application/json": {} },
		});
		expect(result[204]).toBeUndefined();
	});
});
