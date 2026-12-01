import {
	type DefaultError,
	MutationObserver,
	type MutationObserverResult,
	type MutationOptions,
	type QueryClient,
	useQueryClient,
} from "@tanstack/solid-query";
import {
	createEffect,
	createMemo,
	createSignal,
	onCleanup,
	untrack,
} from "solid-js";
import { memoFields } from "@/utils/memo-fields";

/**
 * TanStack Query's `useMutation`, read as plain values the way Query 5 read them.
 *
 * Query 6's Solid hook runs each mutation as a transaction. Every write made beside `mutate()`, and in its
 * callbacks, is held until the mutation and the queries it invalidates have landed, so a modal closed as it
 * saves stays open until then. This drives Query's own observer instead: callbacks run as the mutation
 * settles, `reset` lets go of a submission still in flight, and the callbacks passed to `mutate` only run for
 * the submission that's current. `mutate` returns a promise of the data, which is safe to ignore.
 *
 * @example
 * ```ts
 * import { toast } from "@lucidcms/admin/utils";
 * import { useMutation } from "@lucidcms/admin/hooks";
 *
 * const rebuild = useMutation(() => ({
 * 	mutationFn: rebuildIndexes,
 * 	onSuccess: () => toast({ title: "Rebuilding", status: "success" }),
 * }));
 *
 * rebuild.mutate();
 * ```
 */
export const useMutation = <
	TData = unknown,
	TError = DefaultError,
	TVariables = void,
	TOnMutateResult = unknown,
>(
	options: () => MutationOptions<TData, TError, TVariables, TOnMutateResult>,
	queryClient?: () => QueryClient,
	//* written out, so declarations built on this hook can name Query's result type
): MutationObserverResult<TData, TError, TVariables, TOnMutateResult> => {
	type Result = MutationObserverResult<
		TData,
		TError,
		TVariables,
		TOnMutateResult
	>;

	// ----------------------------------------
	// State & Hooks
	const client = useQueryClient(queryClient?.());
	const observer = new MutationObserver<
		TData,
		TError,
		TVariables,
		TOnMutateResult
	>(client, untrack(options));
	//* bumped by the observer, whose notifications can arrive while Solid is computing
	const [version, setVersion] = createSignal(0, { ownedWrite: true });

	// ----------------------------------------
	// Memos
	const result = createMemo((): Result => {
		version();
		return observer.getCurrentResult();
	});

	// ----------------------------------------
	// Functions
	const mutate: Result["mutate"] = (...[variables, mutateOptions]) => {
		//* the variables are only left out when they may be undefined
		const settled = observer.mutate(variables as TVariables, mutateOptions);
		//* errors also land in `error`, so an ignored promise mustn't surface as an unhandled rejection. Awaiting it
		//* still rejects
		settled.catch(() => undefined);
		return settled;
	};

	// ----------------------------------------
	// Effects
	onCleanup(
		observer.subscribe(() => {
			setVersion((value) => value + 1);
		}),
	);
	createEffect(
		options,
		(next) => {
			observer.setOptions(next);
		},
		{ defer: true },
	);

	// ----------------------------------------
	// Return
	//* `mutate` is kept as written, as it ignores rejections unless awaited
	return memoFields(result, { mutate });
};
