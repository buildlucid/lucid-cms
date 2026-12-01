import type { AgentStreamEvent } from "@lucidcms/types";
import type {
	AgentCompaction,
	AgentConversation,
	AgentMessage,
	AgentMessagePart,
	AgentRun,
	AgentRunOutcome,
	AgentRunResultPart,
	AgentRunStatus,
	AgentRunWaitingFor,
	AgentToolSummary,
	AgentWidgetPart,
} from "@types";
import { createStore, reconcile, snapshot } from "solid-js";
import type { PillVariant } from "@/components/Pill/Pill";
import type { StatusIndicatorVariant } from "@/components/StatusIndicator/StatusIndicator";
import T, { translateAdminCopy } from "@/translations";
import {
	askTool,
	builderChangesWidget,
	finishTool,
	progressTool,
	screenWidget,
	subagentWaitWidget,
	subagentWidget,
} from "@/utils/agent-tools";

/**
 * How a part shows in the transcript. Runs of rows sit close together, even
 * across messages, so they read as one block. A pending inline interaction is a
 * form; once answered it becomes a row, like one shown in the chat box.
 */
export const partLayout = (
	part: AgentMessagePart,
	hasRow: (widget: AgentWidgetPart) => boolean,
): "row" | "block" | "hidden" => {
	switch (part.type) {
		case "routine":
		case "run-result":
		case "reference":
		case "text": {
			return "block";
		}
		//* the user message shows who sent it by itself
		case "parent": {
			return "hidden";
		}
		case "tool": {
			if (part.name === askTool) return "hidden";
			if (part.name === progressTool) {
				return part.status === "complete" ? "block" : "hidden";
			}

			return part.name === finishTool && part.status === "complete"
				? "hidden"
				: "row";
		}
		//* user messages show the screen they came from by themselves
		case "screen": {
			return "hidden";
		}
		case "widget": {
			//* a reply lists its builder changes together at its end
			if (
				part.key === screenWidget ||
				part.key === builderChangesWidget ||
				part.key === subagentWaitWidget
			) {
				return "hidden";
			}
			//* the sub-agents a reply started always share their card, even if a plugin registers a row for the key
			if (part.key === subagentWidget) return "block";
			if (!part.interaction) return hasRow(part) ? "row" : "block";

			return part.interaction.placement === "inline" &&
				part.interaction.status === "pending"
				? "block"
				: "row";
		}
	}
};

export const messageText = (message: Pick<AgentMessage, "parts">) =>
	message.parts
		.flatMap((part) => {
			if (part.type === "text") return [part.text];
			if (
				part.type === "tool" &&
				part.name === progressTool &&
				part.status === "complete"
			) {
				return [translateAdminCopy(part.summary)];
			}

			return [];
		})
		.join("\n\n")
		.trim();

/**
 * Keeps row identities stable and applies stream deltas to their message and part. Read from the
 * draft to include earlier writes in the same tick.
 */
export const createAgentMessages = () => {
	const [messages, setMessages] = createStore<AgentMessage[]>([]);
	const messageIndices = new Map<string, number>();

	const replace = (rows: AgentMessage[]) => {
		setMessages(reconcile(structuredClone(snapshot(rows)), "id"));

		//* reconciling keeps the rows' order
		messageIndices.clear();
		rows.forEach((message, index) => {
			messageIndices.set(message.id, index);
		});
	};

	const startMessage = (
		event: Extract<AgentStreamEvent, { type: "start" }>,
		conversationId: string,
	) => {
		const index = messageIndices.get(event.messageId);

		setMessages((draft) => {
			//* a restarted turn replaces what the previous attempt streamed
			if (index !== undefined) {
				draft[index].parts = [];
				return;
			}

			messageIndices.set(event.messageId, draft.length);
			draft.push({
				id: event.messageId,
				conversationId,
				runId: event.runId,
				position: (draft.at(-1)?.position ?? 0) + 1,
				role: "assistant",
				parts: [],
				createdAt: new Date().toISOString(),
			});
		});
	};

	const appendText = (index: number, text: string) => {
		setMessages((draft) => {
			const parts = draft[index].parts;
			const last = parts.at(-1);

			if (last?.type === "text") {
				last.text += text;
				return;
			}

			parts.push({ type: "text", text });
		});
	};

	/** Later tool events can leave out fields set when the call started, so tool parts merge. */
	const upsertPart = (
		index: number,
		part: AgentToolSummary | AgentWidgetPart | AgentRunResultPart,
	) => {
		setMessages((draft) => {
			const parts = draft[index].parts;
			const partIndex = parts.findIndex((existing) =>
				part.type === "tool"
					? existing.type === "tool" && existing.id === part.id
					: part.type === "run-result"
						? existing.type === "run-result"
						: existing.type === "widget" &&
							!!part.interaction?.id &&
							existing.interaction?.id === part.interaction.id,
			);

			if (partIndex < 0) {
				parts.push(part);
			} else if (part.type === "tool") {
				Object.assign(parts[partIndex], part);
			} else {
				reconcile(part)(parts[partIndex]);
			}

			if (part.type !== "tool" || part.status !== "skipped") return;

			for (const existing of parts) {
				if (
					existing.type === "widget" &&
					existing.interaction?.toolCallId === part.id &&
					existing.interaction.status === "pending"
				) {
					existing.interaction = {
						...existing.interaction,
						status: "dismissed",
					};
				}
			}
		});
	};

	const apply = (event: AgentStreamEvent, conversationId: string) => {
		if (event.type === "message") {
			const index = messageIndices.get(event.message.id);
			if (index !== undefined) {
				setMessages((draft) => {
					reconcile(event.message)(draft[index]);
				});
				return;
			}

			//* a snapshot includes messages started earlier in the same tick
			replace(
				[...snapshot(messages), event.message].sort(
					(a, b) => a.position - b.position,
				),
			);
			return;
		}

		if (!("messageId" in event)) return;
		if (event.type === "start") return startMessage(event, conversationId);

		const index = messageIndices.get(event.messageId);
		if (index === undefined) return;

		if (event.type === "text-delta") return appendText(index, event.text);

		const { messageId: _, ...part } = event;
		upsertPart(index, part);
	};

	return { messages, replace, apply };
};

/** The active interaction is recovered from saved messages after a reload. */
export const findPendingInteraction = (
	messages: AgentMessage[],
	runId: string | undefined,
) => {
	if (!runId) return undefined;

	for (const message of messages.toReversed()) {
		if (message.runId !== runId) continue;

		for (const part of message.parts.toReversed()) {
			if (part.type === "widget" && part.interaction?.status === "pending") {
				return { runId, widget: part, id: part.interaction.id };
			}
		}
	}

	return undefined;
};

/** Run statuses to filter by, grouped as the status pills show them. Values are comma separated where a pill covers more than one. */
export const runStatusFilters = [
	{ value: "waiting", label: "agent.status.waiting" },
	{ value: "queued,running", label: "agent.status.working" },
	{ value: "interrupted", label: "agent.status.retrying" },
	{ value: "completed", label: "agent.status.done" },
	{ value: "failed", label: "agent.status.failed" },
	{ value: "cancelled", label: "agent.status.stopped" },
] as const;

/** Whether a run is still being worked on by the agent, in this tab or in the background. */
export const isRunWorking = (status: AgentRunStatus | undefined) =>
	status === "queued" || status === "running" || status === "interrupted";

/** Whether a run has stopped for good. */
export const isRunFinished = (status: AgentRunStatus) =>
	status === "completed" || status === "failed" || status === "cancelled";

/** Whether a run is paused while its sub-agents work, which needs nothing from the person. */
export const isWaitingOnSubagents = (
	run: Pick<AgentRun, "status" | "waitingFor"> | null | undefined,
) => run?.status === "waiting" && run.waitingFor === "subagents";

/** Whether a chat's latest run is busy, including one paused while its sub-agents work. */
export const isRunBusy = (run: AgentConversation["latestRun"] | undefined) =>
	isRunWorking(run?.status) || isWaitingOnSubagents(run);

/**
 * Where to mark compactions: before the first message created after each one.
 * `trailing` marks a compaction newer than every message, such as one just run.
 */
export const placeCompactions = (
	messages: AgentMessage[],
	compactions: AgentCompaction[],
) => {
	const before = new Set<string>();
	let trailing = false;

	for (const compaction of compactions) {
		const next = messages.find(
			(message) => (message.createdAt ?? "") > (compaction.createdAt ?? ""),
		);
		if (next) before.add(next.id);
		else {
			trailing = true;
		}
	}

	return { before, trailing };
};

/**
 * Queued input is waiting on the server to start its run: nothing is streaming
 * it, and no person needs to act first. The chat checks back until it starts.
 */
export const awaitsDelivery = (
	conversation: Pick<AgentConversation, "inputs" | "queuePaused" | "latestRun">,
) => {
	if (!conversation.inputs?.length || conversation.queuePaused) return false;
	const status = conversation.latestRun?.status;
	if (isRunWorking(status)) return false;

	//* a waiting run only continues for a steer; a plain follow-up waits for the answer
	return (
		status !== "waiting" ||
		conversation.inputs.some((input) => input.delivery.kind === "steer")
	);
};

/** Whether an event confirms that an interaction was answered or cancelled. */
export const settlesInteraction = (
	event: AgentStreamEvent,
	interactionId: string,
) => {
	const parts =
		event.type === "message"
			? event.message.parts
			: event.type === "widget"
				? [event]
				: [];

	return parts.some(
		(part) =>
			part.type === "widget" &&
			part.interaction?.id === interactionId &&
			(part.interaction.status === "answered" ||
				part.interaction.status === "cancelled"),
	);
};

/** The completed tool calls an event reports, keyed by message and call, with what each changed. */
export const completedTools = (event: AgentStreamEvent) => {
	if (event.type === "tool") {
		return event.status === "complete"
			? [
					{
						key: `${event.messageId}:${event.id}`,
						name: event.name,
						changes: event.changes ?? [],
					},
				]
			: [];
	}
	if (event.type !== "message") return [];

	return event.message.parts.flatMap((part) =>
		part.type === "tool" && part.status === "complete"
			? [
					{
						key: `${event.message.id}:${part.id}`,
						name: part.name,
						changes: part.changes ?? [],
					},
				]
			: [],
	);
};

/** Returns run status copy and styling, marking waiting, failed and review states with `attention`. */
export const getAgentRunDisplay = (
	status: AgentRunStatus,
	outcome?: AgentRunOutcome | null,
	waitingFor?: AgentRunWaitingFor | null,
): {
	label: string;
	variant: PillVariant & StatusIndicatorVariant;
	attention: boolean;
} => {
	//* a run waiting on its sub-agents is still working for the person
	if (isWaitingOnSubagents({ status, waitingFor: waitingFor ?? null })) {
		return {
			label: T()("agent.status.subagents"),
			variant: "info-subtle",
			attention: false,
		};
	}
	switch (status) {
		case "queued":
		case "running":
			return {
				label: T()("agent.status.working"),
				variant: "info-subtle",
				attention: false,
			};
		case "waiting":
			return {
				label: T()("agent.status.waiting"),
				variant: "warning-subtle",
				attention: true,
			};
		case "interrupted":
			return {
				label: T()("agent.status.retrying"),
				variant: "warning-subtle",
				attention: false,
			};
		case "failed":
			return {
				label: T()("agent.status.failed"),
				variant: "danger-subtle",
				attention: true,
			};
		case "cancelled":
			return {
				label: T()("agent.status.stopped"),
				variant: "neutral",
				attention: false,
			};
		case "completed":
			if (outcome === "needs_review") {
				return {
					label: T()("agent.status.review"),
					variant: "warning-subtle",
					attention: true,
				};
			}
			if (outcome === "nothing_to_report") {
				return {
					label: T()("agent.status.nothing"),
					variant: "neutral",
					attention: false,
				};
			}
			return {
				label: T()("agent.status.done"),
				variant: "success-subtle",
				attention: false,
			};
	}
};
