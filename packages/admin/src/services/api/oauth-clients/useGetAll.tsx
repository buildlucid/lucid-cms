import type { OAuthClient, ResponseBody } from "@types";
import { useQuery } from "@/hooks/useQuery/useQuery";
import { queryKeys } from "@/services/query-keys";
import type { QueryHook } from "@/types/utils";
import request from "@/utils/request";

const useGetAll = (params: QueryHook<Record<string, never>>) => {
	// ----------------------------------------
	// Query
	return useQuery(() => ({
		queryKey: [...queryKeys.oauthClients.list(), params.key?.()],
		queryFn: () =>
			request<ResponseBody<OAuthClient[]>>({
				url: "/api/v1/integrations/oauth-clients",
				method: "GET",
			}),
		get enabled() {
			return params.enabled ? params.enabled() : true;
		},
	}));
};

export default useGetAll;
