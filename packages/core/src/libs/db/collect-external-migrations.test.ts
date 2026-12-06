import { expect, test } from "vitest";
import collectExternalMigrations from "./collect-external-migrations.js";

const migration = { up: async () => {} };

test("keys file migrations by their stem and requires a timestamped key", () => {
	const migrations = collectExternalMigrations({
		modules: [
			{
				path: "/project/migrations/1751400000000-example.ts",
				module: { default: migration },
			},
		],
		definitions: [],
	});
	expect(Object.keys(migrations)).toEqual(["1751400000000-example"]);

	expect(() =>
		collectExternalMigrations({
			modules: [],
			definitions: [{ key: "example", migration }],
		}),
	).toThrow('Invalid migration key "example"');
});
