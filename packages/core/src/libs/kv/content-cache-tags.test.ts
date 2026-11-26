import { describe, expect, test } from "vitest";
import type CollectionDefinition from "../collection/definitions/collection/index.js";
import contentCacheTags from "./content-cache-tags.js";

//* only the key and environments are read
const collections = [
	{
		key: "page",
		config: { publishing: { environments: [{ key: "production" }] } },
	},
] as unknown as CollectionDefinition[];

describe("contentCacheTags.read", () => {
	test("stores the read version's tag, so saves to another version keep it", () => {
		expect(
			contentCacheTags.read(collections, "page", "production", {
				filter: { fields: { path: "/about" } },
				sort: [{ key: "fields.title", direction: "asc" }],
			}),
		).toEqual([
			"content-documents:page:production",
			"content-documents-every-version:page",
		]);
	});

	test.each([
		["toolkit sort", { sort: [{ key: "updatedAt", direction: "desc" }] }],
		["toolkit filter", { filter: [{ updatedBy: 1 }, { id: 2 }] }],
		["query string sort", { sort: "-updatedAt" }],
		["query string filter", { filter: ["version", "filter[updatedBy:in]"] }],
	])(
		"stores the collection's tag when a %s reads columns every save writes",
		(_, query) => {
			expect(
				contentCacheTags.read(collections, "page", "production", query),
			).toEqual(["content-documents:page"]);
		},
	);

	test("stores every content tag for a version that's no longer configured", () => {
		expect(contentCacheTags.read(collections, "page", "staging")).toEqual([
			"content-documents",
			"content-media",
			"content-users",
		]);
	});

	test("stores the collection's and users' tags when it includes meta, which shows authors", () => {
		expect(
			contentCacheTags.read(collections, "page", "latest", {
				include: ["bricks", "meta"],
			}),
		).toEqual(["content-documents:page", "content-users"]);
	});
});
