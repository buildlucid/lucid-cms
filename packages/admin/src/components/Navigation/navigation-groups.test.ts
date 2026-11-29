import type { Collection } from "@types";
import { describe, expect, test } from "vitest";
import type { AdminRouteNavigation } from "@/extensions/types/navigation";
import { getNavigationGroups } from "./navigation-groups";

const collection = (key: string, group: Collection["group"] = null) => ({
	key,
	group,
});
const content = (order: number | null = null) => ({
	key: "content",
	label: null,
	order,
});
const route = (key: string, navigation: AdminRouteNavigation) => ({
	key,
	path: `/admin/${key}`,
	navigation,
});

const groupKeys = (
	collections: ReturnType<typeof collection>[],
	routes: ReturnType<typeof route>[] = [],
) =>
	getNavigationGroups({
		collections,
		routes,
		collectionsLabel: "Collections",
		extensionsLabel: "Extensions",
	}).map((group) => [
		group.key,
		group.items.map((item) =>
			item.kind === "collection" ? item.collection.key : item.key,
		),
	]);

describe("getNavigationGroups", () => {
	test("ungrouped collections sit where the first of them was registered", () => {
		expect(
			groupKeys([
				collection("blog", content()),
				collection("simple"),
				collection("redirects", { key: "redirects", label: null, order: null }),
				collection("test"),
			]),
		).toEqual([
			["content", ["blog"]],
			["lucid:collections", ["simple", "test"]],
			["redirects", ["redirects"]],
		]);
	});

	test("order places a link inside its group, and the group where its first ordered link would", () => {
		expect(
			groupKeys([
				collection("simple"),
				collection("menu", { key: "navigation", label: null, order: 1 }),
				collection("blog", content()),
				collection("page", content(0)),
			]),
		).toEqual([
			["content", ["page", "blog"]],
			["navigation", ["menu"]],
			["lucid:collections", ["simple"]],
		]);
	});

	test("routes and collections in one group share the same order", () => {
		expect(
			groupKeys(
				[collection("blog", content(2)), collection("page", content(0))],
				[route("reports", { label: "Reports", group: "content", order: 1 })],
			),
		).toEqual([["content", ["page", "reports", "blog"]]]);
	});
});
