import type {
	AgentToolDetails,
	AgentToolStatus,
} from "../../types/response.js";
import { copy } from "../i18n/index.js";
import { messageText } from "./input.js";
import { summaryInstructions } from "./instructions/messages.js";
import type { StoredAgentMessagePart } from "./messages.js";
import runnerTools from "./runner-tools.js";
import type {
	Checkpoint,
	ConversationContext,
	ModelEvent,
	ModelMessage,
	ModelToolDefinition,
	ToolCall,
} from "./types.js";

export const contextLimits = {
	/** Used until the API reports the model's input limit. */
	defaultTokenLimit: 32_000,
	/** Share of the model's limit at which context compacts before the next request. */
	compactAt: 0.9,
	/** Share of the limit from which people can compact early. */
	suggestAt: 0.8,
	/** Share of the limit kept verbatim, as the most recent messages, after compaction. */
	retainAt: 0.1,
	/** Longest tool result or saved message kept in context. The rest stays readable through the history tool. */
	messageChars: 24_000,
	historyBatch: 50,
	/** Messages listed, and characters returned per page, by the history tool. */
	historyListSize: 10,
	historyPageChars: 8_000,
	historyPreviewChars: 400,
} as const;

export type ContextSetup = {
	instructions: string;
	definitions: ModelToolDefinition[];
};

const encoder = new TextEncoder();

/** About four bytes per token. Provider counts replace this after every request. */
export const estimateTokens = (value: unknown) =>
	Math.ceil(
		encoder.encode(typeof value === "string" ? value : JSON.stringify(value))
			.length / 4,
	);

/** The model a request reports serving, with its limits, as the checkpoint keeps it. */
export const reportedModel = (
	event: Extract<ModelEvent, { type: "start" }>,
): NonNullable<Checkpoint["model"]> => ({
	id: event.model,
	tokenLimit: event.inputTokenLimit,
	toolLimit: event.toolLimit,
	instructionTokens: event.instructionTokens,
});

export const tokenLimit = (checkpoint: Checkpoint) =>
	checkpoint.model?.tokenLimit ?? contextLimits.defaultTokenLimit;

/** Tokens the next request uses: the last provider count plus an estimate for anything added since. */
export const contextTokens = (checkpoint: Checkpoint, setup: ContextSetup) => {
	const { measured } = checkpoint;
	if (measured) {
		return (
			measured.tokens +
			estimateTokens(checkpoint.messages.slice(measured.messages))
		);
	}

	return (
		estimateTokens(checkpoint.messages) +
		estimateTokens(setup.instructions) +
		estimateTokens(setup.definitions) +
		(checkpoint.model?.instructionTokens ?? 0)
	);
};

/** Context compacts before a request that would come close to the model's input limit. */
export const needsCompaction = (checkpoint: Checkpoint, setup: ContextSetup) =>
	contextTokens(checkpoint, setup) >=
	tokenLimit(checkpoint) * contextLimits.compactAt;

/** The snapshot stored on the conversation. Unknown until the API names the model. */
export const conversationContext = (
	checkpoint: Checkpoint,
	setup: ContextSetup,
	status: ConversationContext["status"],
): ConversationContext | null =>
	checkpoint.model
		? {
				model: checkpoint.model.id,
				tokens: contextTokens(checkpoint, setup),
				tokenLimit: checkpoint.model.tokenLimit,
				status,
			}
		: null;

/** Keep persisted source IDs local; only model messages cross the remote boundary. */
export const modelMessages = (
	messages: Checkpoint["messages"],
): ModelMessage[] => messages.map(({ sourceId: _, ...message }) => message);

export const summaryMessage = (summary: string): ModelMessage => ({
	role: "user",
	content: `${summaryInstructions}\n\n${summary}`,
});

type ToolValuePreview = {
	preview: string;
	truncated: true;
	historyMessageId: string;
	toolCallId: string;
	note: string;
};

/** Keeps a long tool value out of context, pointing at the saved message the history tool can read. */
const toolValuePreview = <Value>(
	value: Value,
	source: { messageId: string; toolCallId: string },
): { value: Value | ToolValuePreview; truncated: boolean } => {
	const serialized = JSON.stringify(value ?? null);
	if (serialized.length <= contextLimits.messageChars) {
		return { value, truncated: false };
	}

	return {
		value: {
			preview: serialized.slice(0, contextLimits.messageChars),
			truncated: true,
			historyMessageId: source.messageId,
			toolCallId: source.toolCallId,
			note: `Use ${runnerTools.history.key} to retrieve it in full.`,
		},
		truncated: true,
	};
};

/** Saved terminal parts are receipts, including completions ahead of the cursor. */
export const isToolCallComplete = (checkpoint: Checkpoint, callId: string) =>
	checkpoint.parts.some(
		(part) =>
			part.type === "tool" &&
			part.id === callId &&
			(part.status === "complete" ||
				part.status === "failed" ||
				part.status === "skipped"),
	);

export const advanceToolCursor = (checkpoint: Checkpoint) => {
	for (const call of checkpoint.calls.slice(checkpoint.cursor)) {
		if (!isToolCallComplete(checkpoint, call.id)) break;
		checkpoint.cursor++;
	}
};

/**
 * Records a tool call's result in the reply being written and in the context
 * the model reads next. The full result is saved with the message, so context
 * only needs a preview of a long one. Without a summary, the call keeps the one
 * it had while running. Returns the saved part.
 */
export const settleToolCall = (
	checkpoint: Checkpoint,
	call: ToolCall,
	result: {
		status: AgentToolStatus;
		output: unknown;
		summary?: AgentToolDetails["summary"];
		changes?: AgentToolDetails["changes"];
	},
) => {
	let settled: AgentToolDetails | undefined;
	for (const part of checkpoint.parts) {
		if (part.type === "tool" && part.id === call.id) {
			part.status = result.status;
			part.output = result.output;
			if (result.summary) part.summary = result.summary;
			if (result.changes?.length) part.changes = result.changes;
			settled = part;
		}
	}

	const preview = toolValuePreview(result.output, {
		messageId: checkpoint.messageId,
		toolCallId: call.id,
	});
	if (preview.truncated) checkpoint.trimmed = true;

	const callIndex = checkpoint.calls.findIndex((value) => value.id === call.id);
	const laterCalls = new Set(
		checkpoint.calls.slice(callIndex + 1).map((value) => value.id),
	);
	let nextResult = checkpoint.messages.length;
	for (let i = checkpoint.messages.length - 1; i >= 0; i--) {
		const message = checkpoint.messages[i];
		if (message?.role !== "tool" || message.sourceId !== checkpoint.messageId) {
			break;
		}
		if (laterCalls.has(message.toolCallId)) nextResult = i;
	}
	checkpoint.messages.splice(nextResult, 0, {
		sourceId: checkpoint.messageId,
		role: "tool",
		toolCallId: call.id,
		name: call.name,
		output: preview.value,
	});

	return (
		settled ?? {
			type: "tool" as const,
			id: call.id,
			key: call.name,
			input: call.input,
			...result,
			summary: result.summary ?? copy.literal(call.name.replaceAll("_", " ")),
		}
	);
};

/**
 * A saved message as model context. An assistant's tool calls replay as real
 * calls and results, like a live turn, so the model never sees them as text it
 * wrote and could imitate. Interaction widgets are left out, since each result
 * already records the person's answer. Long values are cut to previews that
 * point at the stored message, which stays readable through the history tool.
 */
export const historyMessage = (message: {
	id: string;
	role: "user" | "assistant";
	position: number;
	parts: StoredAgentMessagePart[];
}) => {
	let truncated = false;
	const text = messageText(message.parts);
	const tools = message.parts.filter((part) => part.type === "tool");
	const preview = <Value>(value: Value, toolCallId: string) => {
		const cut = toolValuePreview(value, { messageId: message.id, toolCallId });
		if (cut.truncated) truncated = true;
		return cut.value;
	};

	const longText = text.length > contextLimits.messageChars;
	if (longText) truncated = true;
	const content = longText
		? `${text.slice(0, contextLimits.messageChars)}\n[More stored in message ${message.id}, history position ${message.position}.]`
		: text ||
			(tools.length ? "" : `[History position ${message.position}: no text.]`);

	const messages: Checkpoint["messages"] =
		message.role === "user"
			? [{ sourceId: message.id, role: "user", content }]
			: [
					{
						sourceId: message.id,
						role: "assistant",
						content,
						...(tools.length
							? {
									toolCalls: tools.map((part) => ({
										id: part.id,
										name: part.key,
										input: preview(part.input, part.id),
									})),
								}
							: {}),
					},
					//* every call needs a result, including one a failed run never finished
					...tools.map((part) => ({
						sourceId: message.id,
						role: "tool" as const,
						toolCallId: part.id,
						name: part.key,
						output: preview(
							part.output ?? { error: "No result was recorded for this call." },
							part.id,
						),
					})),
				];

	return { messages, truncated };
};

/**
 * How many leading messages to summarize. The newest messages, up to `retain`
 * tokens, stay verbatim, and the summarized prefix fits in one `max`-token
 * request. It never splits a saved message or a tool call from its result.
 */
export const compactionCut = (
	messages: Checkpoint["messages"],
	budget: { retain: number; max: number },
) => {
	let desired = messages.length;
	let retained = 0;
	for (let i = messages.length - 1; i >= 0; i--) {
		retained += estimateTokens(messages[i]);
		if (retained > budget.retain) break;
		desired = i;
	}
	const pending = new Set<string>();
	let cut = 0;
	let size = 0;
	for (let i = 0; i < desired; i++) {
		const message = messages[i];
		if (!message) continue;
		size += estimateTokens(message);
		if (size > budget.max) break;
		if (message.role === "assistant") {
			for (const call of message.toolCalls ?? []) pending.add(call.id);
		}
		if (message.role === "tool") pending.delete(message.toolCallId);
		if (
			!pending.size &&
			message.sourceId &&
			message.sourceId !== messages[i + 1]?.sourceId
		) {
			cut = i + 1;
		}
	}
	return cut;
};
