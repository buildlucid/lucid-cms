import type { ResponseBody, ReviewOverview } from "@types";
import { useQuery } from "@/hooks/useQuery/useQuery";
import { queryKeys } from "@/services/query-keys";
import type { QueryHook } from "@/types/utils";
import request from "@/utils/request";

const useGetOverview = (params: QueryHook<Record<string, never>>) =>
	useQuery(() => ({
		queryKey: [...queryKeys.review.overview(), params.key?.()],
		queryFn: () =>
			request<ResponseBody<ReviewOverview>>({
				url: "/api/v1/review/overview",
				method: "GET",
			}),
		get enabled() {
			return params.enabled ? params.enabled() : true;
		},
	}));

export default useGetOverview;
