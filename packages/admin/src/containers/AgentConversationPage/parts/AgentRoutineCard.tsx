import type { AgentConversation, AgentRoutine } from "@types";
import { TbOutlineRepeat } from "solid-icons/tb";
import { type Component, createMemo, For, Show } from "solid-js";
import AgentRunStatus from "@/components/AgentRunStatus/AgentRunStatus";
import AgentSidebarCard from "@/components/AgentSidebarCard/AgentSidebarCard";
import Button from "@/components/Button/Button";
import Pill from "@/components/Pill/Pill";
import api from "@/services/api";
import T, { translateAdminCopy } from "@/translations";
import { getRoutinePause } from "@/utils/agent-access";
import { markdownPreview } from "@/utils/agent-markdown";
import { routineEventLabels } from "@/utils/agent-routine-events";
import { describeSchedule } from "@/utils/agent-schedule";
import dateHelpers from "@/utils/date-helpers";
import AgentCardDetail from "./AgentCardDetail";

const recentRuns = 5;

/** The routine behind a chat, with its latest runs in the chat. Selecting a run scrolls to where it starts. */
const AgentRoutineCard: Component<{
	routine: AgentRoutine;
	conversation: AgentConversation;
	onSelectRun: (runId: string) => void;
	onRuns: () => void;
	onOpen: () => void;
	onClose: () => void;
}> = (props) => {
	// ----------------------------------------
	// Queries & Mutations
	const runs = api.agent.useGetRoutineRuns({
		id: () => props.routine.id,
		queryParams: {
			filters: { conversationId: () => props.conversation.id },
			perPage: recentRuns,
		},
	});

	// ----------------------------------------
	// Memos
	const pause = createMemo(() => getRoutinePause(props.routine));
	const events = createMemo(() =>
		routineEventLabels(props.routine.events).join(", "),
	);
	const chatRuns = createMemo(() => (runs.isSuccess ? runs.data.data : []));

	// ----------------------------------------
	// Render
	return (
		<AgentSidebarCard
			label={T()("agent.routine.label")}
			title={translateAdminCopy(props.routine.label)}
			onClose={props.onClose}
		>
			<div class="grid grid-cols-2 gap-2">
				<Button size="sm" variant="secondary" onClick={() => props.onRuns()}>
					{T()("agent.routine.runs.view")}
				</Button>
				<Button size="sm" variant="outline" onClick={() => props.onOpen()}>
					{props.routine.source === "code"
						? T()("common.details")
						: T()("agent.routine.edit")}
				</Button>
			</div>
			<dl class="flex flex-col gap-2.5 border-t border-border pt-4 text-xs">
				<Show when={props.routine.schedule}>
					{(schedule) => (
						<AgentCardDetail label={T()("common.schedule")}>
							{describeSchedule(schedule().cron)}
						</AgentCardDetail>
					)}
				</Show>
				<Show when={events()}>
					{(labels) => (
						<AgentCardDetail label={T()("agent.routine.events.title")}>
							<span class="truncate" title={labels()}>
								{labels()}
							</span>
						</AgentCardDetail>
					)}
				</Show>
				{/* show paused status even without a schedule */}
				<Show when={pause().paused || props.routine.schedule}>
					<AgentCardDetail label={T()("agent.routine.next.run")}>
						<Show
							when={!pause().paused && props.routine.nextRunAt}
							fallback={
								<Pill
									size="xs"
									variant="warning-subtle"
									tooltip={pause().reason}
								>
									{T()("agent.routine.paused")}
								</Pill>
							}
						>
							{(next) => (
								<time
									datetime={next()}
									title={dateHelpers.formatFullDate(next(), {
										includeTime: true,
									})}
								>
									{dateHelpers.formatTimestamp(next())}
								</time>
							)}
						</Show>
					</AgentCardDetail>
				</Show>
			</dl>
			<Show when={chatRuns().length}>
				<section
					aria-labelledby="agent-routine-card-runs"
					class="flex flex-col gap-2 border-t border-border pt-4"
				>
					<h4 id="agent-routine-card-runs" class="text-xs text-muted">
						{T()("agent.routine.chat.runs")}
					</h4>
					<ul class="flex flex-col gap-0.5">
						<For each={chatRuns()}>
							{(run) => (
								<li>
									<button
										type="button"
										class="-mx-1.5 flex w-[calc(100%+0.75rem)] items-center gap-2.5 rounded-md p-1.5 text-start hover:bg-card-hover focus-ring"
										onClick={() => props.onSelectRun(run.id)}
									>
										<span
											class="flex h-9 w-7 shrink-0 items-center justify-center rounded-sm border border-border text-muted"
											aria-hidden="true"
										>
											<TbOutlineRepeat size={10} />
										</span>
										<span class="min-w-0 grow">
											<time
												datetime={run.createdAt ?? undefined}
												title={dateHelpers.formatFullDate(run.createdAt, {
													includeTime: true,
												})}
												class="block truncate text-xs text-title"
											>
												{dateHelpers.formatTimestamp(run.createdAt)}
											</time>
											<span class="block truncate text-2xs text-muted">
												{(run.summary && markdownPreview(run.summary)) ||
													T()("agent.routine.run.no.summary")}
											</span>
										</span>
										<AgentRunStatus
											status={run.status}
											outcome={run.outcome}
											waitingFor={run.waitingFor}
										/>
									</button>
								</li>
							)}
						</For>
					</ul>
				</section>
			</Show>
		</AgentSidebarCard>
	);
};

export default AgentRoutineCard;
