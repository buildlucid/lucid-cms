import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
import constants from "../../constants/constants.js";

const directory = new URL("./migrations/", import.meta.url);
const sources = readdirSync(directory)
	.filter((file) => /^\d{8}-.+\.ts$/.test(file))
	.map((file) => readFileSync(new URL(file, directory), "utf8"));

const indexes = sources.flatMap((source) =>
	Array.from(
		source.matchAll(/\.createIndex\(\s*"([^"]+)"\s*\)([\s\S]*?)\.execute\(\)/g),
		([, name = "", chain = ""]) => ({
			name,
			table: chain.match(/\.on\(\s*"([^"]+)"/)?.[1],
			unique: chain.includes(".unique()"),
		}),
	),
);
const constraints = sources.flatMap((source) =>
	Array.from(
		source.matchAll(/\.add(\w+)Constraint\(\s*"([^"]+)"/g),
		([, kind = "", name = ""]) => ({ kind, name }),
	),
);

//* Postgres cuts longer identifiers short, so two long names could clash
test("core index and constraint names fit the Postgres name limit", () => {
	for (const { name } of [...indexes, ...constraints]) {
		expect(Buffer.byteLength(name), name).toBeLessThanOrEqual(
			constants.db.minTableNameByteLimit,
		);
	}
});

test("core index names start with idx_ or uniq_ and their table", () => {
	expect(indexes.length).toBeGreaterThan(0);
	for (const index of indexes) {
		const prefix = index.unique ? "uniq_" : "idx_";
		expect(index.name).toMatch(new RegExp(`^${prefix}${index.table}_`));
	}
	for (const constraint of constraints) {
		if (constraint.kind !== "Unique") continue;
		expect(constraint.name).toMatch(/^uniq_lucid_/);
	}
});
