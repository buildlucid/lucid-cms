import { expect, test } from "vitest";
import z from "zod";
import validateSchema from "./validate-schema.js";

test("runs a Zod schema's async refinements once", async () => {
	let calls = 0;
	const schema = z.string().refine(async (value) => {
		calls++;
		return value.length > 3;
	});

	await expect(validateSchema(schema, "long enough")).resolves.toEqual({
		value: "long enough",
	});
	expect(calls).toBe(1);
});
