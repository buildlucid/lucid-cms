import type { ResponseBody, Settings, SettingsInclude } from "@types";
import { createMemo } from "solid-js";
import { useQuery } from "@/hooks/useQuery/useQuery";
import { queryKeys } from "@/services/query-keys";
import type { QueryHook } from "@/types/utils";
import request from "@/utils/request";
import serviceHelpers from "@/utils/service-helpers";

interface QueryParams {
	include?: Partial<Record<SettingsInclude, boolean>>;
}

const useGetSettings = (params?: QueryHook<QueryParams>) => {
	const queryParams = createMemo(() =>
		serviceHelpers.getQueryParams<QueryParams>(params?.queryParams || {}),
	);
	const queryKey = createMemo(() => serviceHelpers.getQueryKey(queryParams()));

	// -----------------------------
	// Query
	return useQuery(() => ({
		queryKey: [...queryKeys.settings.detail(), queryKey(), params?.key?.()],
		queryFn: () =>
			request<ResponseBody<Settings>>({
				url: "/api/v1/settings",
				query: queryParams(),
				method: "GET",
			}),
		staleTime: params?.staleTime,
		get enabled() {
			return params?.enabled ? params.enabled() : true;
		},
	}));
};

export default useGetSettings;
