import { expect, test } from "vitest";
import jsonSchemaRoot from "./json-schema-root.js";

test("follows a root reference with escaped and percent-encoded names", () => {
	const definition = { type: "object" };

	expect(
		jsonSchemaRoot({
			$ref: "#/$defs/a~1b%20c",
			$defs: { "a/b c": definition },
		}),
	).toBe(definition);
});

test("prefers the raw name, as Zod writes IDs into references unescaped", () => {
	const definition = { type: "object" };
	const $defs = {
		"Review%Input": definition,
		"Review%20Input": definition,
		"Review Input": { type: "string" },
	};

	expect(jsonSchemaRoot({ $ref: "#/$defs/Review%Input", $defs })).toBe(
		definition,
	);
	expect(jsonSchemaRoot({ $ref: "#/$defs/Review%20Input", $defs })).toBe(
		definition,
	);
});

test("follows past annotations but keeps the schema when other keywords constrain it", () => {
	const $defs = { Base: { type: "object" } };
	const constrained = { $ref: "#/$defs/Base", required: ["id"], $defs };

	expect(jsonSchemaRoot({ $ref: "#/$defs/Base", title: "Base", $defs })).toBe(
		$defs.Base,
	);
	expect(jsonSchemaRoot(constrained)).toBe(constrained);
});
