import { useLocation } from "@solidjs/router";
import { useQueryClient } from "@tanstack/solid-query";
import { type Component, createMemo, createSignal, untrack } from "solid-js";
import AgentHistoryList from "@/components/AgentHistoryList/AgentHistoryList";
import CreateMenu, {
	type CreateMenuAction,
} from "@/components/CreateMenu/CreateMenu";
import type { FilterField } from "@/components/FilterPanel/FilterPanel";
import PageLayout from "@/components/PageLayout/PageLayout";
import QueryToolbar from "@/components/QueryToolbar/QueryToolbar";
import { usePageTitle } from "@/hooks/usePageTitle/usePageTitle";
import useQueryState, {
	sort,
	textFilter,
} from "@/hooks/useQueryState/useQueryState";
import api from "@/services/api";
import { queryKeys } from "@/services/query-keys";
import T, { translateAdminCopy } from "@/translations";
import { getAgentAccess } from "@/utils/agent-access";
import { runStatusFilters } from "@/utils/agent-chat";
import { getNewChatHref } from "@/utils/home-view";

const AgentHistoryPage: Component = () => {
	// ----------------------------------------
	// State & Hooks
	usePageTitle(
		() => `${T()("routes.agent.history")} · ${T()("routes.agent.title")}`,
	);
	const queryClient = useQueryClient();
	//* the agent home's search link opens this page with the filters showing
	const location = useLocation<{ filtersOpen?: boolean }>();
	const [filtersOpen, setFiltersOpen] = createSignal(
		untrack(() => location.state?.filtersOpen === true),
	);
	const searchParams = useQueryState({
		mode: "url",
		schema: {
			filters: {
				title: textFilter(),
				agentKey: textFilter(),
				routineId: textFilter(),
				status: textFilter(),
			},
			sorts: {
				updatedAt: sort({ defaultValue: "desc" }),
				createdAt: sort(),
				title: sort(),
			},
		},
		singleSort: true,
	});

	// ----------------------------------------
	// Queries
	const routines = api.agent.useGetRoutines();

	// ----------------------------------------
	// Memos
	const createActions = createMemo<CreateMenuAction[]>(() =>
		getAgentAccess().chat.length > 0
			? [
					{
						type: "link",
						label: T()("agent.chat.new"),
						href: getNewChatHref(),
					},
				]
			: [],
	);
	const filterFields = createMemo(() => {
		const agents = getAgentAccess().all;
		const fields: FilterField[] = [
			{ label: T()("common.title"), key: "title", type: "text" },
			{
				label: T()("common.status"),
				key: "status",
				type: "select",
				options: runStatusFilters.map((status) => ({
					value: status.value,
					label: T()(status.label),
				})),
			},
		];
		if (agents.length > 1) {
			fields.push({
				label: T()("agent.select.label"),
				key: "agentKey",
				type: "select",
				options: agents.map((agent) => ({
					value: agent.key,
					label: agent.label,
				})),
			});
		}
		if (routines.data?.data.length) {
			fields.push({
				label: T()("agent.history.routine"),
				key: "routineId",
				type: "select",
				options: routines.data.data.map((routine) => ({
					value: routine.id,
					label: translateAdminCopy(routine.label),
				})),
			});
		}
		return fields;
	});

	// ----------------------------------------
	// Render
	return (
		<PageLayout.Root>
			<PageLayout.Header
				title={T()("routes.agent.history")}
				description={T()("routes.agent.history.description")}
				actions={<CreateMenu actions={createActions()} />}
			>
				<QueryToolbar
					queryState={searchParams}
					onRefresh={() =>
						queryClient.invalidateQueries({
							queryKey: queryKeys.agent.conversationLists(),
						})
					}
					filterSubject={T()("agent.history.subject")}
					filterFields={filterFields()}
					filtersOpen={filtersOpen()}
					onFiltersOpenChange={setFiltersOpen}
					sorts={[
						{ label: T()("common.updated.at"), key: "updatedAt" },
						{ label: T()("common.created.at"), key: "createdAt" },
						{ label: T()("common.title"), key: "title" },
					]}
					perPage
				/>
			</PageLayout.Header>
			<PageLayout.Body>
				<AgentHistoryList searchParams={searchParams} />
			</PageLayout.Body>
		</PageLayout.Root>
	);
};

export default AgentHistoryPage;
