import {
	type Accessor,
	createEffect,
	createMemo,
	createSignal,
	untrack,
} from "solid-js";

interface ListQuery {
	/** Which query key the rows on screen belong to (see the admin `useQuery`). Query 6 keeps the same data object across keys, so this tells them apart. */
	dataHash: string | undefined;
	isLoading: boolean;
	isPlaceholderData: boolean;
	isSuccess: boolean;
}

/**
 * How a list that belongs to one record should show its query, such as a
 * drawer of one user's logins or one collection's documents.
 *
 * A list query keeps its previous rows while the next ones load, which suits a
 * page, sort or filter change: the rows stay, dimmed, as `stale`. When the
 * record itself changes, the kept rows belong to another record, so they count
 * as `loading` and are never shown.
 *
 * @example
 * ```tsx
 * const logins = api.userLogins.useGetMultiple({ ... });
 * const list = useScopedListState(logins, () => props.userId);
 *
 * return <Table.Root loading={list.loading()} stale={list.stale()} />;
 * ```
 */
const useScopedListState = (query: ListQuery, scope: Accessor<unknown>) => {
	// ----------------------------------------
	// State
	const [settled, setSettled] = createSignal<{
		scope: unknown;
		hash: string | undefined;
	}>();

	// ----------------------------------------
	// Memos
	//* kept rows count as this record's only when they're the rows that last settled for it
	const inScope = createMemo(() => {
		const current = settled();
		return (
			current !== undefined &&
			current.scope === scope() &&
			current.hash === query.dataHash
		);
	});
	const loading = createMemo(
		() => query.isLoading || (query.isPlaceholderData && !inScope()),
	);
	const stale = createMemo(() => query.isPlaceholderData && inScope());

	// ----------------------------------------
	// Effects
	createEffect(
		() =>
			query.isSuccess && !query.isPlaceholderData
				? { scope: scope(), hash: query.dataHash }
				: undefined,
		(next) => {
			if (!next) return;
			//* the same rows are already settled. That includes the moment a scope
			//* changes before its query does, when the rows are still the old record's
			if (untrack(settled)?.hash === next.hash) return;

			setSettled(next);
		},
	);

	return { loading, stale };
};

export default useScopedListState;
