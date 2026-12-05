import { infiniteQueryOptions } from "@tanstack/solid-query";
import type { DocumentVersion, ResponseBody } from "@types";
import type { Accessor } from "solid-js";
import { useInfiniteQuery } from "@/hooks/useInfiniteQuery/useInfiniteQuery";
import { queryKeys } from "@/services/query-keys";
import { getRequestInterfaceLocale } from "@/translations";
import type { QueryHook } from "@/types/utils";
import helpers from "@/utils/helpers";
import request, { type RequestParams } from "@/utils/request";

interface QueryParams {
	location: {
		collectionKey: Accessor<string | undefined> | string;
		documentId: Accessor<number | undefined> | number;
	};
	perPage?: Accessor<number> | number;
}

export const getMultipleRevisionsReq = ({
	collectionKey,
	documentId,
	...options
}: Pick<RequestParams, "signal" | "displayErrorToast" | "query"> & {
	collectionKey: string | undefined;
	documentId: number | undefined;
}) =>
	request<ResponseBody<DocumentVersion[]>>({
		url: `/api/v1/documents/${encodeURIComponent(String(collectionKey))}/${documentId}/revisions`,
		...options,
	});

/** Loads revisions newest first. `fetchNextPage` appends a page and refreshes reload all loaded pages. */
const useGetMultipleRevisions = (params: QueryHook<QueryParams>) =>
	useInfiniteQuery(() => {
		const collectionKey = helpers.resolveValue(
			params.queryParams.location.collectionKey,
		);
		const documentId = helpers.resolveValue(
			params.queryParams.location.documentId,
		);
		const query = {
			sort: { createdAt: "desc" },
			perPage: helpers.resolveValue(params.queryParams.perPage),
		};

		return infiniteQueryOptions({
			//* Nest the key under the single-page query so invalidation refreshes both.
			queryKey: [
				...queryKeys.documents.revisions(
					collectionKey,
					documentId,
					query,
					getRequestInterfaceLocale(),
				),
				"pages",
			] as const,
			queryFn: ({ pageParam, signal }) =>
				getMultipleRevisionsReq({
					collectionKey,
					documentId,
					query: { ...query, page: pageParam },
					signal,
					displayErrorToast: false,
				}),
			initialPageParam: 1,
			getNextPageParam: (page) =>
				page.pagination &&
				page.pagination.currentPage < page.pagination.lastPage
					? page.pagination.currentPage + 1
					: undefined,
			enabled:
				collectionKey !== undefined &&
				documentId !== undefined &&
				(params.enabled?.() ?? true),
			refetchOnWindowFocus: params.refetchOnWindowFocus,
		});
	});

export default useGetMultipleRevisions;
