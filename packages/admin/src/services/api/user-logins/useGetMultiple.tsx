import { keepPreviousData } from "@tanstack/solid-query";
import type { ResponseBody, UserLogin } from "@types";
import { createMemo } from "solid-js";
import { useQuery } from "@/hooks/useQuery/useQuery";
import { queryKeys } from "@/services/query-keys";
import type { QueryHook } from "@/types/utils";
import request from "@/utils/request";
import serviceHelpers from "@/utils/service-helpers";

interface QueryParams {
	queryString?: () => string;
	location?: {
		userId: () => number | undefined;
	};
	filters?: {
		[key: string]: () => string | number | undefined;
	};
}

const useGetMultiple = (params: QueryHook<QueryParams>) => {
	const queryParams = createMemo(() =>
		serviceHelpers.getQueryParams<QueryParams>(params?.queryParams || {}),
	);
	const queryKey = createMemo(() => serviceHelpers.getQueryKey(queryParams()));

	// -----------------------------
	// Query
	return useQuery(() => ({
		queryKey: [...queryKeys.userLogins.list(), queryKey(), params.key?.()],
		queryFn: () =>
			request<ResponseBody<UserLogin[]>>({
				url: `/api/v1/users/logins/${queryParams().location?.userId}`,
				query: queryParams(),
				method: "GET",
			}),
		placeholderData: keepPreviousData,
		get enabled() {
			return params.enabled ? params.enabled() : true;
		},
	}));
};

export default useGetMultiple;
