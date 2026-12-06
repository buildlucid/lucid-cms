import { createRoot, createSignal, flush } from "solid-js";
import { afterEach, describe, expect, it } from "vitest";
import {
	arrayFilter,
	booleanFilter,
	pagination,
	sort,
	textFilter,
} from "./codecs";
import createQueryState, {
	type CreateQueryStateConfig,
} from "./createQueryState";
import type { QueryStateSchema, QueryStateStorageAdapter } from "./types";

const buildSchema = (): QueryStateSchema => ({
	filters: {
		title: textFilter(),
		isDeleted: booleanFilter(),
		author: arrayFilter({ defaultOperator: "in" }),
	},
	sorts: {
		updatedAt: sort({ defaultValue: "desc" }),
		createdAt: sort(),
	},
	pagination: pagination({ defaultPage: 1, defaultPerPage: 10 }),
});

//* mimics browser search-param storage with a reactive signal so back/forward
//* navigation can be simulated by writing to the signal directly
const createTestUrlAdapter = (
	initial = "",
): QueryStateStorageAdapter & { set: (search: string) => void } => {
	const [get, set] = createSignal(initial);
	return {
		search: get,
		write: set,
		set,
	};
};

const disposers: Array<() => void> = [];
afterEach(() => {
	for (const dispose of disposers.splice(0)) dispose();
});

//* owned by a root of its own, so tests write to it from outside, as handlers do
const createQuery = (config: CreateQueryStateConfig) =>
	createRoot((dispose) => {
		disposers.push(dispose);
		return createQueryState(config);
	});

describe("createQueryState - memory mode", () => {
	it("is ready immediately and exposes schema defaults", () => {
		const query = createQuery({
			schema: buildSchema(),
			adapter: createTestUrlAdapter(),
		});

		expect(query.ready()).toBe(true);
		expect(query.filters().get("title")).toBe("");
		expect(query.filterStates().get("author")).toEqual({
			value: [],
			operator: "in",
		});
		expect(query.getFilter("author")).toEqual({
			value: [],
			operator: "in",
		});
		expect(query.sorts().get("updatedAt")).toBe("desc");
		expect(query.pagination()).toEqual({ page: 1, perPage: 10 });
	});

	it("setFilter updates canonical state and query string", () => {
		const query = createQuery({
			schema: buildSchema(),
			adapter: createTestUrlAdapter(),
		});

		query.setFilter("title", "hello");
		flush();
		expect(query.filters().get("title")).toBe("hello");
		expect(query.hasFiltersApplied()).toBe(true);
		expect(new URLSearchParams(query.queryString()).get("filter[title]")).toBe(
			"hello",
		);
	});

	it("serializes dotted environment status filter keys", () => {
		const query = createQuery({
			schema: {
				filters: { "envStatus.production": textFilter() },
			},
			adapter: createTestUrlAdapter(),
		});

		query.setFilter("envStatus.production", {
			value: "out-of-sync",
			operator: "=",
		});
		flush();

		expect(
			new URLSearchParams(query.queryString()).get(
				"filter[envStatus.production:=]",
			),
		).toBe("out-of-sync");
	});

	it("builds the same query string as URL mode", () => {
		const schema = buildSchema();
		const memory = createQuery({
			schema,
			adapter: createTestUrlAdapter(),
		});
		const url = createQuery({
			schema: buildSchema(),
			adapter: createTestUrlAdapter(),
		});

		memory.setParams({
			filters: { author: [1, 2] },
			pagination: { page: 3 },
		});
		url.setParams({ filters: { author: [1, 2] }, pagination: { page: 3 } });
		flush();

		expect(memory.queryString()).toBe(url.queryString());
		expect(
			new URLSearchParams(memory.queryString()).getAll("filter[author:in]"),
		).toEqual(["1", "2"]);
	});

	it("setFilter accepts explicit operator metadata", () => {
		const adapter = createTestUrlAdapter();
		const query = createQuery({
			schema: buildSchema(),
			adapter,
		});

		query.setFilter("author", { value: [1, 2], operator: "in" });
		flush();
		expect(query.filters().get("author")).toEqual([1, 2]);
		expect(query.getFilter("author")).toEqual({
			value: [1, 2],
			operator: "in",
		});

		const storageParams = new URLSearchParams(adapter.search());
		expect(storageParams.get("filter[author]")).toBeNull();
		expect(storageParams.get("filter[author:in]")).toBe("1,2");
		expect(
			new URLSearchParams(query.queryString()).getAll("filter[author:in]"),
		).toEqual(["1", "2"]);
	});

	it("setOrFilterGroups updates state, storage and query string", () => {
		const adapter = createTestUrlAdapter();
		const query = createQuery({
			schema: buildSchema(),
			adapter,
		});

		query.setOrFilterGroups([
			[
				{ key: "title", value: "home", operator: "contains" },
				{ key: "author", value: [1, 2], operator: "in" },
			],
			[{ key: "isDeleted", value: false }],
		]);
		flush();

		expect(query.orFilterGroups()).toEqual([
			[
				{ key: "title", value: "home", operator: "contains" },
				{ key: "author", value: [1, 2], operator: "in" },
			],
			[{ key: "isDeleted", value: false }],
		]);
		expect(
			new URLSearchParams(adapter.search()).get(
				"filter[or][0][title:contains]",
			),
		).toBe("home");
		expect(
			new URLSearchParams(query.queryString()).getAll(
				"filter[or][0][author:in]",
			),
		).toEqual(["1", "2"]);
	});

	it("compacts OR group indexes when groups are removed", () => {
		const adapter = createTestUrlAdapter();
		const query = createQuery({
			schema: buildSchema(),
			adapter,
		});

		query.setOrFilterGroups([
			[{ key: "title", value: "home", operator: "contains" }],
			[{ key: "isDeleted", value: false }],
		]);
		//* drop the first group - the remaining group must move to index 0
		query.setOrFilterGroups([[{ key: "isDeleted", value: false }]]);
		flush();

		const params = new URLSearchParams(adapter.search());
		expect(params.get("filter[or][0][isDeleted]")).toBe("0");
		expect(params.get("filter[or][1][isDeleted]")).toBeNull();
		expect(params.get("filter[or][0][title:contains]")).toBeNull();
		expect(params.get("filter[or][1][title:contains]")).toBeNull();
	});

	it("drops empty OR conditions and groups instead of writing broken params", () => {
		const adapter = createTestUrlAdapter();
		const query = createQuery({
			schema: buildSchema(),
			adapter,
		});

		query.setOrFilterGroups([
			[{ key: "title", value: "", operator: "contains" }],
			[{ key: "title", value: "home", operator: "contains" }],
		]);
		flush();

		expect(query.orFilterGroups()).toEqual([
			[{ key: "title", value: "home", operator: "contains" }],
		]);
		const params = new URLSearchParams(adapter.search());
		expect(params.get("filter[or][0][title:contains]")).toBe("home");
		expect(params.get("filter[or][1][title:contains]")).toBeNull();
	});

	it("clearOrFilterGroups removes grouped OR filters", () => {
		const adapter = createTestUrlAdapter();
		const query = createQuery({
			schema: buildSchema(),
			adapter,
		});

		query.setOrFilterGroups([[{ key: "title", value: "home" }]]);
		query.clearOrFilterGroups();
		flush();

		expect(query.orFilterGroups()).toEqual([]);
		expect(adapter.search()).toBe("");
	});

	it("setParams accepts explicit filter operator metadata", () => {
		const adapter = createTestUrlAdapter();
		const query = createQuery({
			schema: buildSchema(),
			adapter,
		});

		query.setParams({
			filters: { author: { value: [3, 4], operator: "not-in" } },
		});
		flush();
		expect(query.filterStates().get("author")).toEqual({
			value: [3, 4],
			operator: "not-in",
		});
		expect(
			new URLSearchParams(adapter.search()).get("filter[author:not-in]"),
		).toBe("3,4");
	});

	it("setFilterOperator updates the operator without losing the value", () => {
		const adapter = createTestUrlAdapter();
		const query = createQuery({
			schema: buildSchema(),
			adapter,
		});

		query.setFilter("author", [1, 2]);
		flush();
		expect(new URLSearchParams(adapter.search()).get("filter[author]")).toBe(
			"1,2",
		);

		query.setFilterOperator("author", "not-in");
		flush();
		expect(query.getFilter("author")).toEqual({
			value: [1, 2],
			operator: "not-in",
		});
		const params = new URLSearchParams(adapter.search());
		expect(params.get("filter[author]")).toBeNull();
		expect(params.get("filter[author:not-in]")).toBe("1,2");
	});

	it("preserves explicit default operators even for default filter values", () => {
		const adapter = createTestUrlAdapter();
		const query = createQuery({
			schema: buildSchema(),
			adapter,
		});

		query.setFilterOperator("author", "in");
		flush();
		expect(query.getFilter("author")).toEqual({
			value: [],
			operator: "in",
		});
		expect(new URLSearchParams(adapter.search()).get("filter[author:in]")).toBe(
			"",
		);
		expect(query.hasFiltersApplied()).toBe(false);
		expect(query.filtersAreDefault()).toBe(false);
	});
});

describe("createQueryState - storage sync", () => {
	it("mirrors programmatic writes to storage, omitting defaults", () => {
		const adapter = createTestUrlAdapter();
		const query = createQuery({
			schema: buildSchema(),
			adapter,
		});

		query.setFilter("title", "hello");
		flush();
		expect(new URLSearchParams(adapter.search()).get("filter[title]")).toBe(
			"hello",
		);

		query.clearFilter("title");
		flush();
		expect(adapter.search()).toBe("");
	});

	it("keeps raw default-operator writes in the compact URL form", () => {
		const adapter = createTestUrlAdapter();
		const query = createQuery({
			schema: buildSchema(),
			adapter,
		});

		query.setFilter("author", [1, 2]);
		flush();
		const params = new URLSearchParams(adapter.search());
		expect(params.get("filter[author]")).toBe("1,2");
		expect(params.get("filter[author:in]")).toBeNull();
	});

	it("hydrates initial state from storage", () => {
		const query = createQuery({
			schema: buildSchema(),
			adapter: createTestUrlAdapter("filter[title]=hi&page=2"),
		});

		expect(query.filters().get("title")).toBe("hi");
		expect(query.pagination().page).toBe(2);
	});

	it("hydrates OR filter groups from storage on initial load", () => {
		const query = createQuery({
			schema: buildSchema(),
			adapter: createTestUrlAdapter(
				"filter[or][0][title:contains]=home&filter[or][1][isDeleted]=0",
			),
		});

		expect(query.orFilterGroups()).toEqual([
			[{ key: "title", value: "home", operator: "contains" }],
			[{ key: "isDeleted", value: false }],
		]);
		expect(query.hasFiltersApplied()).toBe(true);
	});

	it("rehydrates OR filter groups on external navigation (back/forward)", async () => {
		const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
		const adapter = createTestUrlAdapter();
		const query = createQuery({ schema: buildSchema(), adapter });

		query.setOrFilterGroups([
			[{ key: "title", value: "home", operator: "contains" }],
		]);
		await tick();
		expect(query.orFilterGroups()).toHaveLength(1);

		//* simulate the browser navigating back to a URL with different OR groups
		adapter.set("filter[or][0][isDeleted]=1");
		await tick();
		expect(query.orFilterGroups()).toEqual([
			[{ key: "isDeleted", value: true, operator: undefined }],
		]);

		//* navigating back to the empty initial URL clears OR groups
		adapter.set("");
		await tick();
		expect(query.orFilterGroups()).toEqual([]);
	});

	it("rehydrates on external navigation (back/forward)", async () => {
		//* external navigation is picked up by a reactive effect (as it would be
		//* when the router updates location.search), so we flush effects between steps
		const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
		const adapter = createTestUrlAdapter();
		const query = createQuery({ schema: buildSchema(), adapter });

		query.setFilter("title", "hello");
		await tick();
		expect(query.filters().get("title")).toBe("hello");

		//* simulate the browser navigating back to an earlier URL
		adapter.set("filter[title]=older");
		await tick();
		expect(query.filters().get("title")).toBe("older");

		//* simulate navigating back to the empty initial URL
		adapter.set("");
		await tick();
		expect(query.filters().get("title")).toBe("");
	});

	it("does not let a stale storage value overwrite its own recent write", () => {
		const adapter = createTestUrlAdapter();
		const query = createQuery({
			schema: buildSchema(),
			adapter,
		});

		//* the write the hook makes should be recognized as its own
		query.setFilter("title", "hello");
		flush();
		expect(query.filters().get("title")).toBe("hello");
		expect(new URLSearchParams(adapter.search()).get("filter[title]")).toBe(
			"hello",
		);
	});
});

describe("createQueryState - sorts and pagination", () => {
	it("respects single-sort by clearing other sorts", () => {
		const query = createQuery({
			schema: buildSchema(),
			options: { singleSort: true },
			adapter: createTestUrlAdapter(),
		});

		query.setSort("createdAt", "asc");
		flush();
		expect(query.sorts().get("createdAt")).toBe("asc");
		expect(query.sorts().get("updatedAt")).toBeUndefined();
	});

	it("merges sorts when single-sort is disabled", () => {
		const query = createQuery({
			schema: buildSchema(),
			adapter: createTestUrlAdapter(),
		});

		query.setSort("createdAt", "asc");
		flush();
		expect(query.sorts().get("createdAt")).toBe("asc");
		expect(query.sorts().get("updatedAt")).toBe("desc");
	});

	it("setPerPage resets to the first page", () => {
		const query = createQuery({
			schema: buildSchema(),
			adapter: createTestUrlAdapter(),
		});

		query.setPage(4);
		flush();
		expect(query.pagination().page).toBe(4);
		query.setPerPage(20);
		flush();
		expect(query.pagination()).toEqual({ page: 1, perPage: 20 });
	});
});

describe("createQueryState - reset", () => {
	it("replaceFilters clears existing filter state before applying the replacement", () => {
		const adapter = createTestUrlAdapter();
		const query = createQuery({
			schema: buildSchema(),
			adapter,
		});

		query.setParams({
			filters: {
				title: { value: "existing", operator: "contains" },
				author: { value: [1], operator: "not-in" },
			},
			orFilterGroups: [[{ key: "isDeleted", value: false }]],
			pagination: { page: 4, perPage: 20 },
		});

		query.replaceFilters({
			isDeleted: { value: true, operator: "=" },
		});
		flush();

		expect(query.filterStates().get("title")).toEqual({ value: "" });
		expect(query.filterStates().get("author")).toEqual({ value: [] });
		expect(query.filterStates().get("isDeleted")).toEqual({
			value: true,
			operator: "=",
		});
		expect(query.orFilterGroups()).toEqual([]);
		expect(query.pagination()).toEqual({ page: 1, perPage: 20 });
		expect(adapter.search()).not.toContain("existing");
		expect(adapter.search()).not.toContain("not-in");
	});

	it("clearFilters removes active filters instead of restoring defaults", () => {
		const adapter = createTestUrlAdapter();
		const query = createQuery({
			schema: buildSchema(),
			adapter,
		});

		query.setParams({
			filters: { title: "x", author: [1] },
			orFilterGroups: [[{ key: "isDeleted", value: false }]],
		});
		query.clearFilters();
		flush();

		expect(query.hasFiltersApplied()).toBe(false);
		expect(query.filterStates().get("author")).toEqual({ value: [] });
		expect(query.orFilterGroups()).toEqual([]);
		expect(new URLSearchParams(adapter.search()).has("filter[clear]")).toBe(
			true,
		);
	});

	it("resetFilters returns filters to schema defaults and clears storage", () => {
		const adapter = createTestUrlAdapter();
		const query = createQuery({
			schema: buildSchema(),
			adapter,
		});

		query.setParams({
			filters: { title: "x", author: [1] },
			orFilterGroups: [[{ key: "isDeleted", value: false }]],
		});
		flush();
		expect(query.hasFiltersApplied()).toBe(true);

		query.resetFilters();
		flush();
		expect(query.filtersAreDefault()).toBe(true);
		expect(query.filters().get("title")).toBe("");
		expect(query.filters().get("author")).toEqual([]);
		expect(query.orFilterGroups()).toEqual([]);
		expect(new URLSearchParams(adapter.search()).has("filter[title]")).toBe(
			false,
		);
	});
});

describe("createQueryState - ready() with awaitSchema", () => {
	it("stays false until setSchema is called", () => {
		const query = createQuery({
			schema: { sorts: { updatedAt: sort({ defaultValue: "desc" }) } },
			options: { awaitSchema: true },
			adapter: createTestUrlAdapter(),
		});

		expect(query.ready()).toBe(false);
		query.setSchema({ filters: { title: textFilter() } });
		flush();
		expect(query.ready()).toBe(true);
		expect(query.filters().get("title")).toBe("");
	});

	it("setSchema picks up storage values for newly registered filters", () => {
		const query = createQuery({
			schema: {},
			options: { awaitSchema: true },
			adapter: createTestUrlAdapter("filter[title]=hydrated"),
		});

		expect(query.filters().get("title")).toBeUndefined();
		query.setSchema({ filters: { title: textFilter() } });
		flush();
		expect(query.filters().get("title")).toBe("hydrated");
	});

	it("setSchema removes stale owned filter params from storage", () => {
		const adapter = createTestUrlAdapter(
			"filter[title]=stale&filter[author:in]=1&foo=bar",
		);
		const query = createQuery({
			schema: buildSchema(),
			adapter,
		});

		query.setSchema({
			filters: { author: arrayFilter({ defaultOperator: "in" }) },
		});
		flush();

		expect(query.filters().get("title")).toBeUndefined();
		expect(query.filters().get("author")).toEqual([1]);
		const params = new URLSearchParams(adapter.search());
		expect(params.get("filter[title]")).toBeNull();
		expect(params.get("filter[author:in]")).toBe("1");
		expect(params.get("foo")).toBe("bar");
	});
});
