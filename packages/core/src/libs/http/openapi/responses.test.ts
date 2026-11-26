import { describe, expect, it } from "vitest";
import z from "zod";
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
