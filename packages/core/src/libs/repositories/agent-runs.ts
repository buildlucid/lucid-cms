import { type Insertable, sql } from "kysely";
import constants from "../../constants/constants.js";
import type { QueryParams } from "../../types/query-params.js";
import type {
	AgentRunOutcome,
	AgentRunWaitingFor,
} from "../../types/response.js";
import { isTerminalRunStatus } from "../agent/run-status.js";
import type { Checkpoint } from "../agent/types.js";
import type { LucidDatabase } from "../db/client/index.js";
import queryBuilder from "../db/query-builder/index.js";
import {
	type AgentRunStatus,
	agentRunsTable,
	type LucidAgentRuns,
} from "../db/tables/agent-runs.js";
import StaticRepository from "./parents/static-repository.js";

export default class AgentRunsRepository extends StaticRepository<"lucid_agent_runs"> {
	constructor(db: LucidDatabase) {
		super(db, agentRunsTable);
	}

	/** Concurrent retries may create the same run; preserve the first checkpoint. */
	async createOnce(data: Insertable<LucidAgentRuns>) {
		const query = this.db
			.insertInto("lucid_agent_runs")
			.values(data)
			.onConflict((conflict) =>
				conflict
					.column("id")
					.doUpdateSet({ id: data.id })
					.where("lucid_agent_runs.conversation_id", "=", data.conversation_id),
			)
			.returning("id");

		const result = await this.executeQuery(() => query.executeTakeFirst(), {
			method: "createOnce",
		});

		return result.response;
	}
	async selectForExecution(runId: string) {
		const query = this.db
			.selectFrom("lucid_agent_runs")
			.innerJoin(
				"lucid_agent_conversations",
				"lucid_agent_conversations.id",
				"lucid_agent_runs.conversation_id",
			)
			.select([
				"lucid_agent_runs.id",
				"lucid_agent_runs.conversation_id",
				"lucid_agent_runs.routine_id",
				"lucid_agent_runs.user_id",
				"lucid_agent_runs.status",
				"lucid_agent_runs.created_at",
				"lucid_agent_runs.finished_at",
				"lucid_agent_runs.checkpoint",
				"lucid_agent_runs.execution_version",
				"lucid_agent_conversations.agent_key",
				"lucid_agent_conversations.kind as conversation_kind",
				"lucid_agent_conversations.user_id as conversation_user_id",
				"lucid_agent_conversations.routine_id as conversation_routine_id",
			])
			.where("lucid_agent_runs.id", "=", runId);

		const exec = await this.executeQuery(() => query.executeTakeFirst(), {
			method: "selectForExecution",
		});

		return exec.response;
	}
	/** A run with how it ended and its chat's agent, for run-finished hooks. */
	async selectFinished(runId: string) {
		const query = this.db
			.selectFrom("lucid_agent_runs")
			.innerJoin(
				"lucid_agent_conversations",
				"lucid_agent_conversations.id",
				"lucid_agent_runs.conversation_id",
			)
			.select([
				"lucid_agent_runs.id",
				"lucid_agent_runs.conversation_id",
				"lucid_agent_runs.routine_id",
				"lucid_agent_runs.user_id",
				"lucid_agent_runs.status",
				"lucid_agent_runs.outcome",
				"lucid_agent_runs.summary",
				"lucid_agent_runs.error_message",
				"lucid_agent_conversations.agent_key",
			])
			.where("lucid_agent_runs.id", "=", runId);

		const exec = await this.executeQuery(() => query.executeTakeFirst(), {
			method: "selectFinished",
		});

		return exec.response;
	}
	async selectMultipleForRoutine(props: {
		routineId: string;
		queryParams: Partial<QueryParams>;
	}) {
		const { main, count } = queryBuilder.main(
			{
				main: this.db
					.selectFrom("lucid_agent_runs")
					.select([
						"id",
						"conversation_id",
						"routine_id",
						"status",
						"outcome",
						"waiting_for",
						"summary",
						"error_message",
						"created_at",
						"started_at",
						"finished_at",
					])
					.where("routine_id", "=", props.routineId)
					.orderBy("created_at", "desc")
					.orderBy("id", "desc"),
				count: this.db
					.selectFrom("lucid_agent_runs")
					.select((eb) => eb.fn.countAll<number>().as("count"))
					.where("routine_id", "=", props.routineId),
			},
			{
				queryParams: props.queryParams,
				database: this.dbAdapter.config,
				meta: this.config.queryConfig,
			},
		);

		const exec = await this.executeQuery(
			() =>
				Promise.all([
					main.execute(),
					count?.executeTakeFirst() as Promise<{ count: number } | undefined>,
				]),
			{ method: "selectMultipleForRoutine" },
		);
		if (exec.response.error) return exec.response;

		return this.validateResponse(exec, {
			enabled: true,
			mode: "multiple-count",
			select: [
				"id",
				"conversation_id",
				"routine_id",
				"status",
				"outcome",
				"waiting_for",
				"summary",
				"error_message",
				"created_at",
				"started_at",
				"finished_at",
			],
		});
	}
	/** The most recent run of each routine. */
	async selectLatestForRoutines(routineIds: string[]) {
		if (!routineIds.length) return { error: undefined, data: [] };

		const query = this.db
			.selectFrom("lucid_agent_runs as run")
			.select([
				"run.id",
				"run.routine_id",
				"run.conversation_id",
				"run.status",
				"run.outcome",
				"run.waiting_for",
				"run.created_at",
			])
			.where("run.routine_id", "in", routineIds)
			.where(({ eb, selectFrom }) =>
				eb(
					"run.id",
					"=",
					selectFrom("lucid_agent_runs as latest")
						.select("latest.id")
						.whereRef("latest.routine_id", "=", "run.routine_id")
						.orderBy("latest.created_at", "desc")
						.orderBy("latest.id", "desc")
						.limit(1),
				),
			);

		const exec = await this.executeQuery(() => query.execute(), {
			method: "selectLatestForRoutines",
		});

		return exec.response;
	}
	/** Reads the run's conversation kind, and its parent's for a sub-agent chat, to distinguish routine and personal chats. */
	async selectConversationKind(runId: string) {
		const query = this.db
			.selectFrom("lucid_agent_runs")
			.innerJoin(
				"lucid_agent_conversations",
				"lucid_agent_conversations.id",
				"lucid_agent_runs.conversation_id",
			)
			.leftJoin(
				"lucid_agent_conversations as parent",
				"parent.id",
				"lucid_agent_conversations.parent_conversation_id",
			)
			.select(["lucid_agent_conversations.kind", "parent.kind as parent_kind"])
			.where("lucid_agent_runs.id", "=", runId);

		const exec = await this.executeQuery(() => query.executeTakeFirst(), {
			method: "selectConversationKind",
		});

		return exec.response;
	}
	/** The last summary a routine left for its next run. */
	async selectLatestSummary(routineId: string) {
		const query = this.db
			.selectFrom("lucid_agent_runs")
			.select(["summary", "finished_at"])
			.where("routine_id", "=", routineId)
			.where("summary", "is not", null)
			.orderBy("finished_at", "desc")
			.limit(1);

		const exec = await this.executeQuery(() => query.executeTakeFirst(), {
			method: "selectLatestSummary",
		});

		return exec.response;
	}
	async selectResults(runIds: string[]) {
		const query = this.db
			.selectFrom("lucid_agent_runs")
			.select(["id", "outcome", "summary", "finished_at"])
			.where("id", "in", runIds)
			.where("status", "=", "completed")
			.where("outcome", "is not", null);

		const exec = await this.executeQuery(() => query.execute(), {
			method: "selectResults",
		});

		return exec.response;
	}
	/** Waiting and interrupted runs still block the routine's next occurrence, as do any runs in the chat it reuses. */
	async selectActiveForRoutine(props: {
		routineId: string;
		conversationId: string | null;
	}) {
		const query = this.db
			.selectFrom("lucid_agent_runs")
			.select("id")
			.where((eb) =>
				eb.or([
					eb("routine_id", "=", props.routineId),
					...(props.conversationId
						? [eb("conversation_id", "=", props.conversationId)]
						: []),
				]),
			)
			.where("status", "in", constants.agent.runStatuses.active)
			.limit(1);

		const exec = await this.executeQuery(() => query.executeTakeFirst(), {
			method: "selectActiveForRoutine",
		});

		return exec.response;
	}
	/** Runs whose worker stopped: interrupted ones, and queued ones no worker picked up. */
	async selectRecoverable(props: { staleBefore: string; limit: number }) {
		const query = this.db
			.selectFrom("lucid_agent_runs")
			.select([
				"id",
				"conversation_id",
				"routine_id",
				"user_id",
				"recoveries",
				"checkpoint",
			])
			.where((eb) =>
				eb.or([
					eb("status", "=", "interrupted"),
					eb.and([
						eb("status", "=", "queued"),
						eb("updated_at", "<", props.staleBefore),
					]),
				]),
			)
			.orderBy("updated_at", "asc")
			.limit(props.limit);

		const exec = await this.executeQuery(() => query.execute(), {
			method: "selectRecoverable",
		});

		return exec.response;
	}
	/**
	 * Checks indexed sources for deliverable input, active runs, due routines, pending content
	 * changes or unsettled usage before scheduling an agent tick.
	 */
	async hasTickWork(props: { now: string }) {
		const found = sql.lit(1).as("found");
		const query = this.db.selectNoFrom((eb) =>
			eb
				.or([
					eb.exists(
						eb
							.selectFrom("lucid_agent_inputs")
							.select(found)
							//* literals let SQLite match the partial index, which a bound IN list can't
							.where(
								"status",
								"in",
								constants.agent.deliverableInputStatuses.map((status) =>
									sql.lit(status),
								),
							),
					),
					eb.exists(
						eb
							.selectFrom("lucid_agent_runs")
							.select(found)
							.where("status", "in", constants.agent.runStatuses.active),
					),
					eb.exists(
						eb
							.selectFrom("lucid_agent_routines")
							.select(found)
							.where(
								"enabled",
								"=",
								this.dbAdapter.getDefault("boolean", "true"),
							)
							.where("next_run_at", "<=", props.now),
					),
					eb.exists(eb.selectFrom("lucid_agent_routine_pending").select(found)),
					eb.exists(
						eb
							.selectFrom("lucid_ai_generations")
							.select(found)
							.where("status", "=", sql.lit("pending"))
							.where("session_type", "=", "agent")
							.where("feature_key", "in", constants.agent.usageFeatureKeys),
					),
				])
				.as("has_work"),
		);

		const exec = await this.executeQuery(() => query.executeTakeFirst(), {
			method: "hasTickWork",
		});
		if (exec.response.error) return exec.response;

		return {
			error: undefined,
			data: Number(exec.response.data?.has_work) === 1,
		};
	}
	/**
	 * Selects overdue waits that have not notified their user, filtered by screen or non-screen calls.
	 * @remarks Separate filters prevent either maintenance batch from filling with waits handled by the other.
	 */
	async selectUnnotifiedWaiting(props: {
		waitingBefore: string;
		screen: boolean;
		limit: number;
	}) {
		const query = this.db
			.selectFrom("lucid_agent_runs")
			.innerJoin(
				"lucid_agent_conversations",
				"lucid_agent_conversations.id",
				"lucid_agent_runs.conversation_id",
			)
			.select([
				"lucid_agent_runs.id",
				"lucid_agent_runs.conversation_id",
				"lucid_agent_runs.user_id",
				"lucid_agent_runs.checkpoint",
				"lucid_agent_runs.execution_version",
				"lucid_agent_conversations.title",
			])
			.where("lucid_agent_runs.status", "=", "waiting")
			.where("lucid_agent_runs.waiting_for", "=", "person")
			.where("lucid_agent_runs.user_id", "is not", null)
			.where("lucid_agent_runs.input_notified_at", "is", null)
			.where("lucid_agent_runs.updated_at", "<", props.waitingBefore)
			.where((eb) => {
				const widgetKey = eb
					.ref("lucid_agent_runs.checkpoint", "->>")
					.key("pending")
					.key("widget")
					.key("key");
				const screenKey = constants.agent.widgets.screen;

				return props.screen
					? eb(widgetKey, "=", screenKey)
					: eb.or([eb(widgetKey, "is", null), eb(widgetKey, "!=", screenKey)]);
			})
			.orderBy("lucid_agent_runs.updated_at", "asc")
			.limit(props.limit);

		const exec = await this.executeQuery(() => query.execute(), {
			method: "selectUnnotifiedWaiting",
		});

		return exec.response;
	}
	/**
	 * Locks the run through transaction completion and reports whether it is running.
	 * @remarks Check before tool writes to prevent changes after cancellation.
	 */
	async lockRunning(runId: string) {
		const query = this.db
			.updateTable("lucid_agent_runs")
			.set({ status: "running" })
			.where("id", "=", runId)
			.where("status", "=", "running")
			.returning("id");

		const exec = await this.executeQuery(() => query.executeTakeFirst(), {
			method: "lockRunning",
		});
		if (exec.response.error) return exec.response;

		return { error: undefined, data: exec.response.data !== undefined };
	}
	/** Records that the parent heard about these sub-agent chats' finished runs, so it isn't told again. */
	async markParentNotified(props: { conversationIds: string[]; now: string }) {
		if (props.conversationIds.length === 0) {
			return { error: undefined, data: undefined };
		}

		const query = this.db
			.updateTable("lucid_agent_runs")
			.set({ parent_notified_at: props.now })
			.where("conversation_id", "in", props.conversationIds)
			.where("status", "in", constants.agent.runStatuses.terminal)
			.where("parent_notified_at", "is", null);

		const exec = await this.executeQuery(() => query.execute(), {
			method: "markParentNotified",
		});

		return exec.response;
	}
	/** A page of runs paused until their sub-agents finish, in ID order after a cursor. */
	async selectWaitingForSubagents(props: { after?: string; limit: number }) {
		const query = this.db
			.selectFrom("lucid_agent_runs")
			.select(["id", "conversation_id", "user_id", "checkpoint"])
			.where("status", "=", "waiting")
			.where("waiting_for", "=", "subagents")
			.$if(props.after !== undefined, (query) =>
				query.where("id", ">", props.after ?? ""),
			)
			.orderBy("id", "asc")
			.limit(props.limit);

		const exec = await this.executeQuery(() => query.execute(), {
			method: "selectWaitingForSubagents",
		});

		return exec.response;
	}
	/**
	 * Claims a waiting run's notification for its execution version, returning whether the claim succeeded.
	 * @remarks The version guard prevents claiming a later wait, and the notification guard prevents duplicate claims.
	 */
	async markInputNotified(props: {
		runId: string;
		executionVersion: number;
		now: string;
	}) {
		const query = this.db
			.updateTable("lucid_agent_runs")
			.set({ input_notified_at: props.now })
			.where("id", "=", props.runId)
			.where("status", "=", "waiting")
			.where("execution_version", "=", props.executionVersion)
			.where("input_notified_at", "is", null)
			.returning("id");

		const exec = await this.executeQuery(() => query.executeTakeFirst(), {
			method: "markInputNotified",
		});
		if (exec.response.error) return exec.response;

		return { error: undefined, data: exec.response.data !== undefined };
	}
	/** Moves a run to a new status unless it has already finished. */
	async transition(props: {
		runId: string;
		from: readonly AgentRunStatus[];
		status: AgentRunStatus;
		/** What the run waits for, when it moves to waiting. */
		waitingFor?: AgentRunWaitingFor;
		errorMessage?: string;
		recovered?: boolean;
		now: string;
	}) {
		const terminal = isTerminalRunStatus(props.status);

		const query = this.db
			.updateTable("lucid_agent_runs")
			.set({
				status: props.status,
				waiting_for:
					props.status === "waiting" ? (props.waitingFor ?? "person") : null,
				execution_token: null,
				lease_expires_at: null,
				updated_at: props.now,
				...(props.errorMessage !== undefined
					? { error_message: props.errorMessage }
					: {}),
				...(props.recovered ? { recoveries: sql<number>`recoveries + 1` } : {}),
				...(terminal ? { finished_at: props.now } : {}),
			})
			.where("id", "=", props.runId)
			.where("status", "in", props.from)
			.returning("id");

		const exec = await this.executeQuery(() => query.executeTakeFirst(), {
			method: "transition",
		});
		if (exec.response.error) return exec.response;

		return { error: undefined, data: exec.response.data !== undefined };
	}
	/** Execution token fences a resumed or crashed worker from later writes. */
	async claimExecution(props: {
		runId: string;
		token: string;
		expectedVersion: number;
		now: string;
		leaseExpiresAt: string;
	}) {
		const query = this.db
			.updateTable("lucid_agent_runs")
			.set({
				status: "running",
				execution_token: props.token,
				execution_version: sql<number>`execution_version + 1`,
				lease_expires_at: props.leaseExpiresAt,
				started_at: sql`coalesce(started_at, ${props.now})`,
				input_notified_at: null,
				waiting_for: null,
				updated_at: props.now,
			})
			.where("id", "=", props.runId)
			.where("execution_version", "=", props.expectedVersion)
			.where((eb) =>
				eb.or([
					eb("status", "in", ["queued", "waiting", "interrupted"]),
					eb.and([
						eb("status", "=", "running"),
						eb("lease_expires_at", "<", props.now),
					]),
				]),
			)
			.returning("id");

		const exec = await this.executeQuery(() => query.executeTakeFirst(), {
			method: "claimExecution",
		});
		if (exec.response.error) return exec.response;

		return { error: undefined, data: exec.response.data !== undefined };
	}
	async heartbeatExecution(props: {
		runId: string;
		token: string;
		leaseExpiresAt: string;
		now: string;
	}) {
		const query = this.db
			.updateTable("lucid_agent_runs")
			.set({
				lease_expires_at: props.leaseExpiresAt,
				updated_at: props.now,
			})
			.where("id", "=", props.runId)
			.where("execution_token", "=", props.token)
			.where("status", "=", "running")
			.returning("id");

		const exec = await this.executeQuery(() => query.executeTakeFirst(), {
			method: "heartbeatExecution",
		});
		if (exec.response.error) return exec.response;

		return { error: undefined, data: exec.response.data !== undefined };
	}
	/** Saves progress, or moves the run on, only while this worker holds its token. */
	async updateWithToken(props: {
		runId: string;
		token: string;
		checkpoint: Checkpoint;
		status: AgentRunStatus;
		waitingFor: AgentRunWaitingFor | null;
		errorMessage?: string | null;
		finish?: { outcome: AgentRunOutcome; summary: string };
		now: string;
	}) {
		const terminal = isTerminalRunStatus(props.status);
		const released = props.status !== "running";

		const query = this.db
			.updateTable("lucid_agent_runs")
			.set({
				status: props.status,
				waiting_for: props.waitingFor,
				checkpoint: props.checkpoint,
				updated_at: props.now,
				...(props.errorMessage !== undefined
					? { error_message: props.errorMessage }
					: {}),
				...(props.finish
					? { outcome: props.finish.outcome, summary: props.finish.summary }
					: {}),
				...(terminal ? { finished_at: props.now } : {}),
				...(released ? { lease_expires_at: null, execution_token: null } : {}),
			})
			.where("id", "=", props.runId)
			.where("execution_token", "=", props.token)
			.returning("id");

		const exec = await this.executeQuery(() => query.executeTakeFirst(), {
			method: "updateWithToken",
		});
		if (exec.response.error) return exec.response;

		return { error: undefined, data: exec.response.data !== undefined };
	}
	/** Hands a run to recovery as it was last saved, only while this worker holds its token. */
	async interruptWithToken(props: {
		runId: string;
		token: string;
		now: string;
	}) {
		const query = this.db
			.updateTable("lucid_agent_runs")
			.set({
				status: "interrupted",
				execution_token: null,
				lease_expires_at: null,
				updated_at: props.now,
			})
			.where("id", "=", props.runId)
			.where("execution_token", "=", props.token)
			.returning("id");

		const exec = await this.executeQuery(() => query.executeTakeFirst(), {
			method: "interruptWithToken",
		});
		if (exec.response.error) return exec.response;

		return { error: undefined, data: exec.response.data !== undefined };
	}
	async interruptExpired(props: { now: string }) {
		const query = this.db
			.updateTable("lucid_agent_runs")
			.set({
				status: "interrupted",
				execution_token: null,
				lease_expires_at: null,
				updated_at: props.now,
			})
			.where("status", "=", "running")
			.where("lease_expires_at", "<", props.now);

		const exec = await this.executeQuery(() => query.execute(), {
			method: "interruptExpired",
		});
		if (exec.response.error) return exec.response;

		return { error: undefined, data: undefined };
	}
}
