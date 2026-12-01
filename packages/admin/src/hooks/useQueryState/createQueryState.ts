import {
	type Accessor,
	createEffect,
	createMemo,
	createSignal,
	untrack,
} from "solid-js";
import { DEFAULT_PAGE } from "./codecs";
import {
	applyParams,
	buildQueryString,
	clearFilterState,
	clearFiltersState,
	codecForKey,
	filtersAreDefault,
	hasFiltersApplied,
	parseSearchIntoState,
	resetFiltersState,
	statesEqual,
	stateToStorageSearch,
} from "./engine";
import type {
	FilterMap,
	FilterState,
	FilterStateMap,
	FilterValue,
	OrFilterGroups,
	QueryStateModel,
	QueryStateOptions,
	QueryStateParams,
	QueryStateSchema,
	QueryStateStorageAdapter,
	SortDirection,
	SortMap,
} from "./types";

export interface CreateQueryStateConfig {
	schema?: QueryStateSchema;
	options?: QueryStateOptions;
	adapter: QueryStateStorageAdapter;
}

const normalizeSearch = (search: string): string =>
	new URLSearchParams(search).toString();

const toPublicFilterState = (
	filter: QueryStateModel["filters"][string],
): FilterState => ({
	value: filter.value,
	...(filter.operator !== undefined ? { operator: filter.operator } : {}),
});

/**
 * The query state primitive behind `useQueryState`, with a pluggable storage
 * adapter.
 */
const createQueryState = (config: CreateQueryStateConfig) => {
	const options = config.options;
	const adapter = config.adapter;

	//* Keep current schema and state available to consecutive setters before the next flush.
	let schema = config.schema ?? {};
	const [getSchema, setSchemaSignal] = createSignal<QueryStateSchema>(schema);

	//* initial hydration is synchronous - state always reflects storage + defaults
	const initialSearch = normalizeSearch(untrack(() => adapter.search()));
	let state = parseSearchIntoState(initialSearch, schema);
	const [getState, setState] = createSignal<QueryStateModel>(state);
	const [getReady, setReady] = createSignal(options?.awaitSchema !== true);

	//* Track the last write or navigation so a delayed storage read isn't mistaken for navigation.
	let lastSyncedSearch = initialSearch;
	//* Last observed storage value, used to detect navigation.
	let observedSearch = initialSearch;

	const updateState = (next: QueryStateModel) => {
		if (statesEqual(next, state)) return;
		state = next;
		setState(next);
	};

	/** Rehydrates from a navigation (back/forward, links) the hook hasn't synced yet. */
	const syncFromStorage = (search: string) => {
		if (search === observedSearch) return;
		observedSearch = search;
		if (search === lastSyncedSearch) return;
		lastSyncedSearch = search;
		updateState(parseSearchIntoState(search, schema));
	};

	/** Applies pending navigation before committing the state update. */
	const commit = (update: (current: QueryStateModel) => QueryStateModel) => {
		syncFromStorage(normalizeSearch(untrack(() => adapter.search())));
		updateState(update(state));
		const currentSearch = lastSyncedSearch;
		const nextSearch = normalizeSearch(
			stateToStorageSearch(state, schema, currentSearch),
		);
		lastSyncedSearch = nextSearch;
		if (nextSearch !== currentSearch) adapter.write(nextSearch);
	};

	createEffect(
		() => normalizeSearch(adapter.search()),
		(search) => {
			syncFromStorage(search);
		},
	);

	const setParams = (params: QueryStateParams) => {
		commit((current) => applyParams(current, schema, params, options));
	};

	const setSchema = (next: QueryStateSchema) => {
		syncFromStorage(normalizeSearch(untrack(() => adapter.search())));
		schema = { ...schema, ...next };
		setSchemaSignal(schema);

		//* Reload storage values for newly registered fields.
		const search = lastSyncedSearch;
		const parsed = parseSearchIntoState(search, schema);
		const reconciledSearch = normalizeSearch(
			stateToStorageSearch(parsed, schema, search),
		);
		lastSyncedSearch = reconciledSearch;
		updateState(parsed);
		if (reconciledSearch !== search) adapter.write(reconciledSearch);

		setReady(true);
	};

	const filters: Accessor<FilterMap> = createMemo(
		() =>
			new Map(
				Object.entries(getState().filters).map(([key, filter]) => [
					key,
					filter.value,
				]),
			),
	);
	const filterStates: Accessor<FilterStateMap> = createMemo(
		() =>
			new Map(
				Object.entries(getState().filters).map(([key, filter]) => [
					key,
					toPublicFilterState(filter),
				]),
			),
	);
	const orFilterGroups: Accessor<OrFilterGroups> = createMemo(() =>
		(getState().orFilterGroups ?? []).map((group) =>
			group.map((condition) => ({ ...condition })),
		),
	);
	const sorts: Accessor<SortMap> = createMemo(
		() => new Map(Object.entries(getState().sorts)),
	);
	const paginationAccessor = createMemo(() => getState().pagination);
	const queryString = createMemo(() =>
		buildQueryString(getState(), getSchema()),
	);
	const hasFiltersAppliedMemo = createMemo(() =>
		hasFiltersApplied(getState(), getSchema()),
	);
	const filtersAreDefaultMemo = createMemo(() =>
		filtersAreDefault(getState(), getSchema()),
	);

	return {
		/** Filter values by key. */
		filters,
		/** Filter values and operators by key. */
		filterStates,
		orFilterGroups,
		getFilter: (key: string) => {
			const filter = getState().filters[key];
			return filter ? toPublicFilterState(filter) : undefined;
		},
		sorts,
		pagination: paginationAccessor,
		/** The state as an API query string. */
		queryString,
		/** False until `setSchema` is called, when `awaitSchema` is set. */
		ready: getReady,

		/** Updates filters, sorts and pagination in one go. */
		setParams,
		setFilter: (key: string, value: FilterValue | FilterState) => {
			setParams({ filters: { [key]: value } });
		},
		/** Replaces all filters and returns to the first page. */
		replaceFilters: (filters: NonNullable<QueryStateParams["filters"]>) => {
			commit((current) =>
				applyParams(
					clearFiltersState(current, schema),
					schema,
					{
						filters,
						pagination: {
							page: schema.pagination?.defaultPage ?? DEFAULT_PAGE,
							perPage: current.pagination.perPage,
						},
					},
					options,
				),
			);
		},
		setFilterOperator: (key: string, operator: string | undefined) => {
			commit((current) => {
				const filter = current.filters[key];
				const codec = codecForKey(schema, key, filter?.value);
				const value = filter?.value ?? codec.normalize(codec.defaultValue);
				const filters = { ...current.filters };
				if (
					operator === undefined &&
					!schema.filters?.[key] &&
					codec.isEmpty(value)
				) {
					delete filters[key];
				} else {
					filters[key] = {
						value,
						...(operator !== undefined ? { operator } : {}),
						...(operator !== undefined ? { operatorExplicit: true } : {}),
					};
				}
				return { ...current, filters };
			});
		},
		clearFilter: (key: string) => {
			commit((current) => clearFilterState(current, schema, key));
		},
		/** Clears all filters, keeping any the schema gives a default value. */
		clearFilters: () => {
			commit((current) => clearFiltersState(current, schema));
		},
		/** Sets all filters back to the schema defaults. */
		resetFilters: () => {
			commit((current) => resetFiltersState(current, schema));
		},
		setOrFilterGroups: (groups: OrFilterGroups) => {
			setParams({ orFilterGroups: groups });
		},
		clearOrFilterGroups: () => {
			setParams({ orFilterGroups: [] });
		},

		setSort: (key: string, direction: SortDirection | undefined) => {
			setParams({ sorts: { [key]: direction } });
		},
		setPage: (page: number) => {
			commit((current) => ({
				...current,
				pagination: { ...current.pagination, page },
			}));
		},
		setPerPage: (perPage: number) => {
			commit((current) => ({
				...current,
				pagination: {
					page: schema.pagination?.defaultPage ?? DEFAULT_PAGE,
					perPage,
				},
			}));
		},

		/** True when any filter has a value. */
		hasFiltersApplied: hasFiltersAppliedMemo,
		/** True when the filters match the schema defaults. */
		filtersAreDefault: filtersAreDefaultMemo,
		/** Adds to the schema, such as once a collection's fields have loaded. */
		setSchema,
	};
};

export type QueryStateResponse = ReturnType<typeof createQueryState>;

export default createQueryState;
