import { randomUUID } from "node:crypto";
import type { AgentStreamEvent } from "@lucidcms/types";
import constants from "../../../constants/constants.js";
import {
	type ContextSetup,
	conversationContext,
	isToolCallComplete,
	settleToolCall,
} from "../../../libs/agent/context.js";
import { inputMessageParts } from "../../../libs/agent/input.js";
import { pendingWaitingFor } from "../../../libs/agent/interactions.js";
import type { StoredAgentMessagePart } from "../../../libs/agent/messages.js";
import { isTerminalRunStatus } from "../../../libs/agent/run-status.js";
import type {
	Checkpoint,
	ConversationContext,
} from "../../../libs/agent/types.js";
import type { LucidAgentConversations } from "../../../libs/db/tables/agent-conversations.js";
import type { LucidAgentInputs } from "../../../libs/db/tables/agent-inputs.js";
import type { Select } from "../../../libs/db/types.js";
import { agentFormatter } from "../../../libs/formatters/index.js";
import { copy } from "../../../libs/i18n/index.js";
import logger from "../../../libs/logger/index.js";
import {
	AgentCompactionsRepository,
	AgentConversationsRepository,
	AgentInputsRepository,
	AgentMessagesRepository,
	AgentRunsRepository,
} from "../../../libs/repositories/index.js";
import type {
	AgentReferenceInput,
	AgentRunStatus,
	AgentScreen,
} from "../../../types/response.js";
import type {
	ServiceContext,
	ServiceResponse,
} from "../../../utils/services/types.js";
import withTransaction from "../../../utils/services/with-transaction.js";
import registerReferences from "../references/register.js";
import enqueueRun from "./enqueue-run.js";
import enqueueTitle from "./enqueue-title.js";
import executeRunFinishedHooks from "./execute-run-finished-hooks.js";
import messageContext from "./message-context.js";
import notifyRoutineRun from "./notify-routine-run.js";
import registerUrlKeys from "./register-url-keys.js";
import getParentPart from "./subagents/get-parent-part.js";
import isSubagentWaitOver from "./subagents/is-subagent-wait-over.js";
import stopSubagents from "./subagents/stop-subagents.js";
import wakeParent from "./subagents/wake-parent.js";

export type SessionRun = {
	id: string;
	conversation_id: string;
	routine_id: string | null;
	user_id: number | null;
	execution_version: number;
	agent_key: string;
	conversation_user_id: number | null;
	conversation_kind: LucidAgentConversations["kind"];
	conversation_routine_id: string | null;
};

export type RunSession = NonNullable<
	Awaited<ReturnType<typeof openRunSession>>["data"]
>;

const leaseExpiry = () =>
	new Date(Date.now() + constants.agent.leaseMs).toISOString();

/**
 * Claims a run for this worker and owns it until it stops. Every write is fenced
 * by the execution token, so a stale or cancelled worker cannot overwrite newer state.
 */
const openRunSession = async (
	context: ServiceContext,
	props: {
		run: SessionRun;
		checkpoint: Checkpoint;
		signal?: AbortSignal;
		emit: (event: AgentStreamEvent) => Promise<void>;
	},
) => {
	const { run, checkpoint } = props;
	const runs = new AgentRunsRepository(context.db);
	const Inputs = new AgentInputsRepository(context.db);
	const token = randomUUID();
	const executionVersion = run.execution_version + 1;
	let replyRevision = 0;
	//* tool outputs are the only assistant URL source, so keys only change when a call settles
	const registeredCalls = new Set<string>();

	const claim = await runs.claimExecution({
		runId: run.id,
		token,
		expectedVersion: run.execution_version,
		now: new Date().toISOString(),
		leaseExpiresAt: leaseExpiry(),
	});
	if (claim.error) return claim;
	//* another worker, or a cancellation, took the run
	if (!claim.data) {
		return {
			data: undefined,
			error: {
				type: "basic" as const,
				status: 409,
				key: "agent_run_superseded",
				message: copy("server:agent.run.superseded"),
			},
		};
	}

	const lease = new AbortController();
	//* the slice's hard limit, kept apart from the lease so a step that stops at it can still hand the run back
	const overrun = new AbortController();
	const overrunTimer = setTimeout(
		() => overrun.abort(),
		constants.agent.sliceMs + constants.agent.sliceOverrunMs,
	);
	const signal = AbortSignal.any([
		lease.signal,
		overrun.signal,
		...(props.signal ? [props.signal] : []),
	]);
	const loseLease = () => lease.abort();

	let beating = false;
	const heartbeat = setInterval(async () => {
		if (beating) return;

		beating = true;

		try {
			const renewed = await runs.heartbeatExecution({
				runId: run.id,
				token,
				now: new Date().toISOString(),
				leaseExpiresAt: leaseExpiry(),
			});
			if (renewed.error || !renewed.data) loseLease();
		} catch {
			loseLease();
		} finally {
			beating = false;
		}
	}, constants.agent.heartbeatMs);

	//* once the session ends its lease lapses, so another worker can recover the run, and a step
	//* that ignores the signal has until then to finish
	const abandoned = Promise.withResolvers<void>();
	let abandonTimer: ReturnType<typeof setTimeout> | undefined;
	const onSessionEnd = () => {
		clearInterval(heartbeat);
		abandonTimer = setTimeout(abandoned.resolve, constants.agent.leaseMs);
	};
	if (signal.aborted) onSessionEnd();
	else signal.addEventListener("abort", onSessionEnd, { once: true });

	const write = async (
		status: AgentRunStatus,
		props?: { errorMessage?: string | null; now?: string },
		writeContext = context,
	): ServiceResponse<undefined> => {
		const AgentRuns = new AgentRunsRepository(writeContext.db);
		const updated = await AgentRuns.updateWithToken({
			runId: run.id,
			token,
			checkpoint,
			status,
			waitingFor:
				status === "waiting" ? pendingWaitingFor(checkpoint.pending) : null,
			errorMessage: props?.errorMessage,
			finish: status === "completed" ? checkpoint.finish : undefined,
			now: props?.now ?? new Date().toISOString(),
		});
		if (updated.error) return updated;
		if (!updated.data) {
			loseLease();
			return {
				data: undefined,
				error: {
					type: "basic",
					status: 409,
					key: "agent_run_superseded",
					message: copy("server:agent.run.superseded"),
				},
			};
		}

		return { error: undefined, data: undefined };
	};

	const saveReply = async (
		writeContext = context,
	): ServiceResponse<undefined> => {
		if (!checkpoint.parts.length) return { error: undefined, data: undefined };

		const AgentMessages = new AgentMessagesRepository(writeContext.db);
		const message = await AgentMessages.upsertForRun({
			id: checkpoint.messageId,
			conversationId: run.conversation_id,
			runId: run.id,
			token,
			parts: checkpoint.parts,
			executionVersion,
			revision: ++replyRevision,
			now: new Date().toISOString(),
		});
		if (message.error) return message;
		if (!message.data) {
			loseLease();
			return {
				data: undefined,
				error: {
					type: "basic",
					status: 409,
					key: "agent_run_superseded",
					message: copy("server:agent.run.superseded"),
				},
			};
		}

		return { error: undefined, data: undefined };
	};

	const emit = async (event: AgentStreamEvent) => {
		if (!signal.aborted) await props.emit(event);
	};

	return {
		error: undefined,
		data: {
			signal,
			/** Settles one lease interval after `signal` aborts, when the slice stops waiting on its step. */
			abandoned: abandoned.promise,
			claimSteering: () => Inputs.claimSteering(run.id, token),
			/** Saves steered input as a user message, returning its parts with attachment details. */
			appendInput: async (input: {
				id: string;
				text: string;
				references: AgentReferenceInput[];
				screen: AgentScreen | null;
				timezone: string | null;
				source: Select<LucidAgentInputs>["source"];
				createdAt: string;
			}) =>
				withTransaction<StoredAgentMessagePart[]>(context, async (context) => {
					const references = await registerReferences(context, {
						conversationId: run.conversation_id,
						references: input.references,
						source: { type: "message" },
						skipMissing: true,
					});
					if (references.error) return references;

					//* only the person a run acts for can steer it
					const sent = await messageContext(context, {
						userId: run.user_id,
						timezone: input.timezone,
						sentAt: input.createdAt,
					});
					if (sent.error) return sent;

					const parent =
						input.source === "parent"
							? await getParentPart(context, {
									conversationId: run.conversation_id,
								})
							: undefined;
					if (parent?.error) return parent;

					const parts = [
						...(parent?.data ? [parent.data] : []),
						...inputMessageParts({
							text: input.text,
							references: references.data,
							screen: input.screen,
						}),
						sent.data,
					];

					const AgentMessages = new AgentMessagesRepository(context.db);

					const stored = await AgentMessages.upsertForRun({
						id: input.id,
						conversationId: run.conversation_id,
						runId: run.id,
						token,
						role: "user",
						parts,
						executionVersion,
						revision: ++replyRevision,
						now: input.createdAt,
					});
					if (stored.error) return stored;
					if (!stored.data) {
						loseLease();
						return {
							data: undefined,
							error: {
								type: "basic",
								status: 409,
								key: "agent_run_superseded",
								message: copy("server:agent.run.superseded"),
							},
						};
					}

					const registered = await registerUrlKeys(context, {
						conversationId: run.conversation_id,
						messages: [{ role: "user", parts }],
					});
					if (registered.error) return registered;

					return { error: undefined, data: parts };
				}),
			emit,
			/** Persists the assistant message being written, without the rest of the checkpoint. */
			saveReply: () => saveReply(),
			/** Persists the checkpoint and the assistant message being written, with the URLs its settled tools returned. */
			save: async (): ServiceResponse<undefined> => {
				const settled = checkpoint.parts.flatMap((part) =>
					part.type === "tool" &&
					part.status !== "pending" &&
					part.status !== "running" &&
					!registeredCalls.has(part.id)
						? [part]
						: [],
				);

				const saved = await withTransaction(context, async (context) => {
					const written = await write("running", undefined, context);
					if (written.error) return written;

					const reply = await saveReply(context);
					if (reply.error) return reply;

					return registerUrlKeys(context, {
						conversationId: run.conversation_id,
						messages: [{ role: "assistant", parts: settled }],
					});
				});
				if (saved.error) return saved;

				for (const part of settled) registeredCalls.add(part.id);

				return saved;
			},
			/** Stops execution in a final or paused state, with cancellation handled by `cancelRun`. */
			finish: async (
				status: Exclude<AgentRunStatus, "queued" | "running" | "cancelled">,
				errorMessage?: string,
			): ServiceResponse<{ status: AgentRunStatus }> => {
				//* a failed run pauses its queue for the person to decide, but a sub-agent's queue only holds its parent's messages, which carry on
				if (status === "failed" && checkpoint.mode !== "subagent") {
					const AgentConversations = new AgentConversationsRepository(
						context.db,
					);
					const paused = await AgentConversations.pauseQueue({
						conversationId: run.conversation_id,
						runId: run.id,
						token,
					});
					if (paused.error) return paused;
					if (!paused.data) {
						loseLease();
						return {
							data: undefined,
							error: {
								type: "basic",
								status: 409,
								key: "agent_run_superseded",
								message: copy("server:agent.run.superseded"),
							},
						};
					}
				}

				//* Settle unfinished calls with the run error so the UI stops waiting.
				const abandoned =
					status === "failed"
						? checkpoint.calls
								.filter((call) => !isToolCallComplete(checkpoint, call.id))
								.map((call) =>
									settleToolCall(checkpoint, call, {
										status: "failed",
										output: {
											error:
												errorMessage ??
												context.translate("server:agent.tool.unavailable"),
										},
									}),
								)
						: [];
				if (abandoned.length) checkpoint.pending = undefined;

				const finishedAt = new Date().toISOString();
				const routineResult =
					status === "failed"
						? { status, message: errorMessage ?? "" }
						: status === "completed" && checkpoint.finish
							? { status, ...checkpoint.finish }
							: undefined;

				const finishRun = async (writeContext: ServiceContext) => {
					//* Save the reply before changing run status, while reply writes are still allowed.
					if (abandoned.length) {
						const reply = await saveReply(writeContext);
						if (reply.error) return reply;
					}

					const saved = await write(
						status,
						{
							errorMessage: errorMessage ?? null,
							now: finishedAt,
						},
						writeContext,
					);
					if (saved.error) return saved;

					if (isTerminalRunStatus(status)) {
						const AgentConversations = new AgentConversationsRepository(
							writeContext.db,
						);
						const released = await AgentConversations.releaseRun({
							conversationId: run.conversation_id,
							runId: run.id,
							updatedAt: new Date().toISOString(),
						});
						if (released.error) return released;
					}

					if (status === "completed" && run.conversation_routine_id) {
						await enqueueTitle(writeContext, {
							conversationId: run.conversation_id,
							userId: run.conversation_user_id,
							scope: "conversation",
							runId: run.id,
						});
					}

					if (run.routine_id && routineResult) {
						await notifyRoutineRun(writeContext, {
							runId: run.id,
							routineId: run.routine_id,
							conversationId: run.conversation_id,
							result: routineResult,
						});
					}

					if (isTerminalRunStatus(status)) {
						await executeRunFinishedHooks(writeContext, { runId: run.id });

						//* a sub-agent tells its parent it's done. Other runs stop their sub-agents, since nothing would hear their results
						if (checkpoint.mode === "subagent") {
							await wakeParent(writeContext, {
								conversationId: run.conversation_id,
							});
						} else {
							const stopped = await stopSubagents(writeContext, {
								conversationId: run.conversation_id,
							});
							if (stopped.error) return stopped;
						}
					}

					return { error: undefined, data: undefined };
				};

				//* the status, release and hooks commit together, so a run can't end without its hooks
				const finished = await withTransaction(context, finishRun);
				if (finished.error) return finished;

				//* a sub-agent that finished as this run settled into its wait saw it still working, so the run checks once its wait is saved
				if (
					status === "waiting" &&
					checkpoint.pending?.widget.key ===
						constants.agent.widgets.subagentWait
				) {
					const over = await isSubagentWaitOver(context, {
						conversationId: run.conversation_id,
						checkpoint,
					});
					const queued = over.data
						? await enqueueRun(context, { runId: run.id, userId: run.user_id })
						: undefined;
					const failed = over.error ?? queued?.error;
					//* the wait is saved, so the agent tick resumes it if this check can't
					if (failed) {
						logger.error({
							error: failed,
							message: "Agent run's sub-agent wait could not be checked",
							scope: constants.logScopes.ai,
							data: { runId: run.id },
						});
					}
				}

				for (const part of abandoned) {
					await emit({
						messageId: checkpoint.messageId,
						...agentFormatter.formatTool({ part }),
					});
				}

				if (status === "completed" && run.routine_id && checkpoint.finish) {
					await emit({
						type: "run-result",
						messageId: run.id,
						...checkpoint.finish,
						finishedAt,
					});
				}

				if (errorMessage) await emit({ type: "error", message: errorMessage });

				await emit({ type: "finish", runId: run.id, status });

				return { error: undefined, data: { status } };
			},
			/** Stores the conversation's context for its chat view and streams it. Display state only, so a failed write never stops the run. */
			saveContext: async (
				setup: ContextSetup,
				status: ConversationContext["status"],
			) => {
				const value = conversationContext(checkpoint, setup, status);
				if (!value) return;

				const AgentConversations = new AgentConversationsRepository(context.db);
				await AgentConversations.updateContext({
					conversationId: run.conversation_id,
					runId: run.id,
					context: value,
				});

				const formatted = agentFormatter.formatContext({
					context: value,
					active: true,
				});
				if (formatted) {
					await emit({ type: "context", runId: run.id, context: formatted });
				}
			},
			/** Save the result before the checkpoint so either write can be retried without losing context. */
			storeCompaction: async (record: {
				id: string;
				summary: string;
				throughPosition: number;
			}): ServiceResponse<undefined> => {
				const AgentCompactions = new AgentCompactionsRepository(context.db);
				const stored = await AgentCompactions.storeForRun({
					...record,
					conversationId: run.conversation_id,
					runId: run.id,
					token,
				});
				if (stored.error) return stored;
				if (!stored.data) {
					loseLease();
					return {
						data: undefined,
						error: {
							type: "basic",
							status: 409,
							key: "agent_run_superseded",
							message: copy("server:agent.run.superseded"),
						},
					};
				}

				return write("running");
			},
			/** Interrupts the run so recovery resumes from its last save. */
			interrupt: async (): ServiceResponse<{ status: AgentRunStatus }> => {
				const interrupted = await runs.interruptWithToken({
					runId: run.id,
					token,
					now: new Date().toISOString(),
				});
				loseLease();
				if (interrupted.error) return interrupted;
				if (!interrupted.data) {
					return {
						data: undefined,
						error: {
							type: "basic",
							status: 409,
							key: "agent_run_superseded",
							message: copy("server:agent.run.superseded"),
						},
					};
				}

				return { error: undefined, data: { status: "interrupted" } };
			},
			/** Returns the run to the queue so a background worker continues it. */
			handOff: async (): ServiceResponse<{ status: AgentRunStatus }> => {
				if (lease.signal.aborted) {
					return {
						data: undefined,
						error: {
							type: "basic",
							status: 409,
							key: "agent_run_superseded",
							message: copy("server:agent.run.superseded"),
						},
					};
				}

				const queued = await withTransaction(context, async (context) => {
					const updated = await write("queued", undefined, context);
					if (updated.error) return updated;

					return enqueueRun(context, { runId: run.id, userId: run.user_id });
				});
				if (queued.error) return queued;

				return { error: undefined, data: { status: "queued" } };
			},
			close: () => {
				signal.removeEventListener("abort", onSessionEnd);
				clearInterval(heartbeat);
				clearTimeout(overrunTimer);
				clearTimeout(abandonTimer);
				lease.abort();
			},
		},
	};
};

export default openRunSession;
