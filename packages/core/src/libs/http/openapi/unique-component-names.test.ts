import { expect, test } from "vitest";
import uniqueComponentNames from "./unique-component-names.js";

test("gives same-named components from different schemas different, valid names", () => {
	const text = uniqueComponentNames({
		schema: { $ref: "#/components/schemas/urn:example:Value" },
		components: { schemas: { "urn:example:Value": { type: "string" } } },
	});
	const count = uniqueComponentNames({
		schema: { $ref: "#/components/schemas/urn:example:Value" },
		components: { schemas: { "urn:example:Value": { type: "integer" } } },
	});

	expect(text?.schema.$ref).toMatch(
		/^#\/components\/schemas\/urn_example_Value_[0-9a-f]{8}$/,
	);
	expect(text?.schema.$ref).not.toBe(count?.schema.$ref);
});

test("gives up when two names are the same once made valid", () => {
	expect(
		uniqueComponentNames({
			schema: { $ref: "#/components/schemas/a:b" },
			components: { schemas: { "a:b": { type: "string" }, a_b: {} } },
		}),
	).toBeUndefined();
});
