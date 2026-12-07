import { expect, test } from "vitest";
import z from "zod";
import type { StandardSchemaV1 } from "./types.js";
import validateSchemaArray from "./validate-schema-array.js";

test("fails when an item fails without giving issues", async () => {
	const schema: StandardSchemaV1<unknown, string> = {
		"~standard": {
			version: 1,
			vendor: "test",
			validate: (value) =>
				typeof value === "string" ? { value } : { issues: [] },
		},
	};

	await expect(validateSchemaArray(schema, ["a", 1])).resolves.toEqual({
		issues: [],
	});
});

test("starts each issue path with the item's index", async () => {
	const result = await validateSchemaArray(z.object({ id: z.number() }), [
		{ id: 1 },
		{ id: "2" },
	]);

	expect(result.issues?.map((issue) => issue.path)).toEqual([[1, "id"]]);
});
