import type { AgentCatalog, ResponseBody } from "@types";
import type { Accessor } from "solid-js";
import constants from "@/constants";
import { useQuery } from "@/hooks/useQuery/useQuery";
import { queryKeys } from "@/services/query-keys";
import request from "@/utils/request";

const useGetDefinitions = (params?: { enabled?: Accessor<boolean> }) =>
	useQuery(() => ({
		queryKey: queryKeys.agent.definitions(),
		queryFn: () =>
			request<ResponseBody<AgentCatalog>>({
				url: "/api/v1/agent/definitions",
			}),
		enabled: params?.enabled?.() ?? true,
		staleTime: constants.configStaleTime,
	}));

export default useGetDefinitions;
