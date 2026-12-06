import { expect, test } from "vitest";
import collectSeeds from "./collect-seeds.js";

const seed = { run: async () => {} };

test("keys file seeds by their stem alongside inline definitions", () => {
	const seeds = collectSeeds({
		modules: [
			{ path: "/project/seeds/project-example.ts", module: { default: seed } },
			{ path: "/project/seeds/helpers.ts", module: {} },
		],
		definitions: [{ key: "pages:example", seed }],
	});

	expect(Object.keys(seeds).sort()).toEqual([
		"pages:example",
		"project-example",
	]);
});

test("rejects keys that aren't kebab-case segments", () => {
	for (const key of ["pages:hero_image", "Pages:example", "pages--example"]) {
		expect(() =>
			collectSeeds({ modules: [], definitions: [{ key, seed }] }),
		).toThrow(`Invalid seed key "${key}"`);
	}
});

test("rejects seeds that share a key", () => {
	expect(() =>
		collectSeeds({
			modules: [
				{ path: "/project/seeds/example.ts", module: { default: seed } },
			],
			definitions: [{ key: "example", seed }],
		}),
	).toThrow('Duplicate seed key "example"');
});
