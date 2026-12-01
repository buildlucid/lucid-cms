import type { NotificationTypeSettings, ResponseBody } from "@types";
import { useQuery } from "@/hooks/useQuery/useQuery";
import { queryKeys } from "@/services/query-keys";
import request from "@/utils/request";

const useGetTypes = (params?: { enabled?: () => boolean }) => {
	// -----------------------------
	// Query
	return useQuery(() => ({
		queryKey: queryKeys.notifications.types(),
		queryFn: () =>
			request<ResponseBody<NotificationTypeSettings[]>>({
				url: "/api/v1/notifications/types",
				method: "GET",
			}),
		get enabled() {
			return params?.enabled ? params.enabled() : true;
		},
	}));
};

export default useGetTypes;
