import type { NotificationPreference, ResponseBody } from "@types";
import { useQuery } from "@/hooks/useQuery/useQuery";
import { queryKeys } from "@/services/query-keys";
import request from "@/utils/request";

const useGetPreferences = (params?: { enabled?: () => boolean }) => {
	// -----------------------------
	// Query
	return useQuery(() => ({
		queryKey: queryKeys.notifications.preferences(),
		queryFn: () =>
			request<ResponseBody<NotificationPreference[]>>({
				url: "/api/v1/notifications/preferences",
				method: "GET",
			}),
		get enabled() {
			return params?.enabled ? params.enabled() : true;
		},
	}));
};

export default useGetPreferences;
