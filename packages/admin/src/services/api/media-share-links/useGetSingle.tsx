import type { MediaShareLink, ResponseBody } from "@types";
import { type Accessor, createMemo } from "solid-js";
import { useQuery } from "@/hooks/useQuery/useQuery";
import { queryKeys } from "@/services/query-keys";
import type { QueryHook } from "@/types/utils";
import request from "@/utils/request";
import serviceHelpers from "@/utils/service-helpers";

interface QueryParams {
	location: {
		mediaId: Accessor<number | undefined> | number;
		id: Accessor<number | undefined> | number;
	};
}

const useGetSingle = (params: QueryHook<QueryParams>) => {
	const queryParams = createMemo(() =>
		serviceHelpers.getQueryParams<QueryParams>(params.queryParams),
	);
	const queryKey = createMemo(() => serviceHelpers.getQueryKey(queryParams()));

	// -----------------------------
	// Query
	return useQuery(() => ({
		queryKey: [
			...queryKeys.mediaShareLinks.detail(),
			queryKey(),
			params.key?.(),
		],
		queryFn: () =>
			request<ResponseBody<MediaShareLink>>({
				url: `/api/v1/media/${queryParams().location?.mediaId}/share-links/${queryParams().location?.id}`,
				method: "GET",
			}),
		get enabled() {
			return params.enabled ? params.enabled() : true;
		},
	}));
};

export default useGetSingle;
