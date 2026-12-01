import {
	type DefaultedInfiniteQueryObserverOptions,
	type DefaultError,
	type InfiniteData,
	InfiniteQueryObserver,
	type InfiniteQueryObserverOptions,
	type InfiniteQueryObserverResult,
	type QueryClient,
	type QueryKey,
	useQueryClient,
} from "@tanstack/solid-query";
import { createMemo, untrack } from "solid-js";
import {
	type ObservedResult,
	observeQuery,
} from "@/hooks/useQuery/observe-query";
import { observerOptions } from "@/hooks/useQuery/observer-options";

/** TanStack Query's `useInfiniteQuery`, read as plain values like the admin `useQuery`. */
export const useInfiniteQuery = <
	TQueryFnData = unknown,
	TError = DefaultError,
	TData = InfiniteData<TQueryFnData>,
	TQueryKey extends QueryKey = QueryKey,
	TPageParam = unknown,
>(
	options: () => InfiniteQueryObserverOptions<
		TQueryFnData,
		TError,
		TData,
		TQueryKey,
		TPageParam
	>,
	queryClient?: () => QueryClient,
	//* written out, so declarations built on this hook can name Query's result type
): ObservedResult<InfiniteQueryObserverResult<TData, TError>> => {
	const client = useQueryClient(queryClient?.());
	const defaulted = createMemo(
		(): DefaultedInfiniteQueryObserverOptions<
			TQueryFnData,
			TError,
			TData,
			TQueryKey,
			TPageParam
		> => {
			//* Query applies the same defaults to infinite options, but the type drops the page parameter.
			const resolved = client.defaultQueryOptions(
				options(),
			) as DefaultedInfiniteQueryObserverOptions<
				TQueryFnData,
				TError,
				TData,
				TQueryKey,
				TPageParam
			>;
			return { ...resolved, ...observerOptions(resolved.queryFn) };
		},
	);
	const observer = new InfiniteQueryObserver<
		TQueryFnData,
		TError,
		TData,
		TQueryKey,
		TPageParam
	>(client, untrack(defaulted));

	return observeQuery(observer, defaulted);
};
