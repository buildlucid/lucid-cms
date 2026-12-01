import type { AgentConversationDetails, ResponseBody } from "@types";
import type { Accessor } from "solid-js";
import { useQuery } from "@/hooks/useQuery/useQuery";
import { queryKeys } from "@/services/query-keys";
import request from "@/utils/request";

/**
 * Gets a conversation's web sources. The chat refreshes them after web tools
 * finish and once more when the stream ends.
 */
const useGetConversationDetails = (params: {
	id: Accessor<string | undefined>;
	enabled?: Accessor<boolean>;
}) =>
	useQuery(() => ({
		queryKey: queryKeys.agent.conversationDetails(params.id()),
		queryFn: () =>
			request<ResponseBody<AgentConversationDetails>>({
				url: `/api/v1/agent/conversations/${params.id()}/details`,
			}),
		enabled: params.id() !== undefined && (params.enabled?.() ?? true),
	}));

export default useGetConversationDetails;
