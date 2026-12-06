import { randomUUID } from "node:crypto";
import type { AgentStreamEvent } from "@lucidcms/types";
import { Hono } from "hono";
import {
	afterAll,
	afterEach,
	assert,
	beforeAll,
	beforeEach,
	describe,
	expect,
	test,
	vi,
} from "vitest";
import z from "zod";
import constants from "../../constants/constants.js";
import defineAgent from "../../libs/agent/define-agent.js";
import {
	routineContinuation,
	routineFinishReminder,
} from "../../libs/agent/instructions/messages.js";
import {
	findRunStream,
	savedStreamCursor,
	startRunStream,
} from "../../libs/agent/run-stream.js";
import type {
	AgentRunnerInstance,
	Checkpoint,
	ModelUsage,
} from "../../libs/agent/types.js";
import Migration00000014 from "../../libs/db/migrations/00000014-agent.js";
import { streamRun } from "../../libs/http/utils/agent-stream-events.js";
import * as httpServiceContext from "../../libs/http/utils/create-service-context.js";
import { copy, createTranslationStore } from "../../libs/i18n/index.js";
import { getJobDefinitionRuntime } from "../../libs/jobs/registry.js";
import logger from "../../libs/logger/index.js";
import { aiAccessFeatureSchema } from "../../libs/lucid-remote/schema/connection.js";
import type { AnyNotificationDefinition } from "../../libs/notifications/types.js";
import {
	AgentConversationsRepository,
	AgentInputsRepository,
	AgentMessagesRepository,
	AgentRunsRepository,
	AiGenerationsRepository,
	MediaRepository,
	NotificationRecipientsRepository,
	NotificationsRepository,
} from "../../libs/repositories/index.js";
import defineAgentTool from "../../libs/tools/define-agent-tool.js";
import { agentTools } from "../../libs/tools/lucid-tools.js";
import type { AgentToolHandler } from "../../libs/tools/types.js";
import type { LucidHonoGeneric } from "../../types/hono.js";
import type {
	AgentConfirmationMode,
	AgentReferenceInput,
	AgentRunOutcome,
} from "../../types/response.js";
import LucidError from "../../utils/errors/lucid-error.js";
import createServiceContext from "../../utils/services/create-service-context.js";
import type { ServiceContext } from "../../utils/services/types.js";
import getTestConfig from "../../utils/test-helpers/get-test-config.js";
import isUrlInConversation from "../web/helpers/is-url-in-conversation.js";
import runWebResearch from "../web/helpers/run-web-research.js";
import cancelRun from "./cancel-run.js";
import createRoutine from "./create-routine.js";
import executeRun from "./execute-run.js";
import getConversationDetails from "./get-conversation-details.js";
import getConversation from "./get-conversation.js";
import getMessages from "./get-messages.js";
import getRoutine from "./get-routine.js";
import advanceInputs from "./helpers/advance-inputs.js";
import enqueueRun from "./helpers/enqueue-run.js";
import executeHostedRun from "./helpers/execute-hosted-run.js";
import getInputs from "./helpers/get-inputs.js";
import insertConversation from "./helpers/insert-conversation.js";
import resolveRunSetup from "./helpers/resolve-run-setup.js";
import startRun from "./helpers/start-run.js";
import streamModelTurn from "./helpers/stream-model-turn.js";
import { executeAgentRunJob } from "./jobs/execute-run.js";
import { inputNeededNotification } from "./notifications/input-needed.js";
import { agentNotificationKeys } from "./notifications/keys.js";
import { routineReviewNeededNotification } from "./notifications/routine-review-needed.js";
import notifyWaitingRuns from "./notify-waiting-runs.js";
import recoverRuns from "./recover-runs.js";
import retryConversation from "./retry-conversation.js";
import submitInput from "./submit-input.js";
import updateConversation from "./update-conversation.js";
import updateInput from "./update-input.js";
import updateRoutine from "./update-routine.js";
import watchRun from "./watch-run.js";

const remoteRequest = vi.fn();
vi.mock("./helpers/check-agent-access.js", async (importOriginal) => ({
	...(await importOriginal<typeof import("./helpers/check-agent-access.js")>()),
	default: vi.fn(async (_context, input) => ({
		error: undefined,
		data: {
			agent: input.agentKey === webAgent.key ? webAgent : testAgent,
			authority: {
				principal:
					input.userId === null
						? { type: "system" }
						: { type: "user", userId: input.userId },
				permissions: livePermissions,
				superAdmin: input.userId === null,
			},
		},
	})),
}));
vi.mock("./helpers/stream-model-turn.js", () => ({ default: vi.fn() }));
vi.mock("./helpers/enqueue-run.js", () => ({
	default: vi.fn(async () => ({ error: undefined, data: undefined })),
}));
vi.mock("../connection/token-manager.js", () => ({
	default: async () => ({
		error: undefined,
		data: { accessToken: "test-token", lucidRemoteConnectionId: connectionId },
	}),
}));
vi.mock("../../libs/lucid-remote/client.js", () => ({
	getLucidRemoteClient: () => ({ request: remoteRequest }),
}));

const testConfig = getTestConfig();
let context: ServiceContext;
let userId: number;
let connectionId: number;
let livePermissions: string[] = [];
//* the handler mocks return service results, as core's own tool services do, and each tool throws for them
const writeHandler = vi.fn(async () => ({
	error: undefined,
	data: { output: { done: true }, summary: "Completed the document action." },
}));
const writeTool = defineAgentTool({
	key: "test_write",
	description: "Test write",
	input: z.object({ content: z.string().optional() }),
	output: z.object({ done: z.boolean() }),
	permissions: [],
	handler: async (args) => {
		const result = await writeHandler(args);
		if (result.error) throw new LucidError(result.error);
		return result.data;
	},
});
const restrictedWriteTool = defineAgentTool({
	key: "test_restricted_write",
	description: "Requires permission even without confirmation",
	input: z.object({}),
	output: z.object({ done: z.boolean() }),
	permissions: [],
	inputPermissions: () => ["users:create"],
	handler: async (args) => {
		const result = await writeHandler(args);
		if (result.error) throw new LucidError(result.error);
		return result.data;
	},
});
const readHandler = vi.fn(async () => ({
	error: undefined,
	data: { output: { done: true }, summary: "Completed the document action." },
}));
const readTool = defineAgentTool({
	key: "test_read",
	description: ({ mode }) => `Read in ${mode} mode`,
	input: z.object({}),
	output: z.object({ done: z.boolean() }),
	permissions: [],
	readOnly: true,
	handler: async (args) => {
		const result = await readHandler(args);
		if (result.error) throw new LucidError(result.error);
		return result.data;
	},
});
const parallelHandler = vi.fn<
	AgentToolHandler<
		{ id: string; payload?: string },
		{ id: string; payload?: string }
	>
>(async ({ input }) => ({
	error: undefined,
	data: { output: input, summary: `Read result ${input.id}.` },
}));
const parallelTool = defineAgentTool({
	key: "test_parallel_read",
	label: copy("admin:test.parallel_read.label", {
		data: { source: "document" },
		defaultMessage: "Read {{source}}",
	}),
	description: "Independent test read",
	input: z.object({ id: z.string(), payload: z.string().optional() }),
	output: z.object({ id: z.string(), payload: z.string().optional() }),
	permissions: [],
	inputPermissions: ({ input: { id } }) =>
		id === "restricted" ? ["users:create"] : [],
	readOnly: true,
	parallelSafe: true,
	handler: async (args) => {
		const result = await parallelHandler(args);
		if (result.error) throw new LucidError(result.error);
		return result.data;
	},
});
const prepareSelection = vi.fn(async () => ({
	error: undefined,
	data: {
		interaction: {
			title: "Choose a document",
			placement: "inline" as const,
			data: { ids: [1, 2] },
		},
	},
}));
const selectedHandler = vi.fn(async (response: { id: number }) => ({
	error: undefined,
	data: { output: response, summary: `Selected document ${response.id}.` },
}));
const selectionOptions = {
	description: "Select a document",
	input: z.object({}),
	output: z.object({ id: z.number() }),
	permissions: [],
	interaction: {
		key: "test-picker",
		version: 1,
		data: z.object({ ids: z.array(z.number()) }),
		response: ({ data }: { data: { ids: number[] } }) =>
			z.object({ id: z.number().refine((id) => data.ids.includes(id)) }),
		prepare: async (args) => {
			const result = await prepareSelection(args);
			if (result.error) throw new LucidError(result.error);
			return result.data;
		},
	},
	handler: async ({ response }: { response: { id: number } }) => {
		const result = await selectedHandler(response);
		if (result.error) throw new LucidError(result.error);
		return result.data;
	},
};
const selectionTool = defineAgentTool({
	...selectionOptions,
	key: "test_select",
	readOnly: true,
});
const selectionWriteTool = defineAgentTool({
	...selectionOptions,
	key: "test_select_write",
});
/** Returns a second interaction before completing. */
const stepHandler = vi.fn(
	async ({ data, response }: { data: { step: number }; response: unknown }) =>
		data.step === 1
			? {
					error: undefined,
					data: {
						interaction: {
							title: "Second question",
							placement: "inline" as const,
							data: { step: 2 },
						},
					},
				}
			: {
					error: undefined,
					data: {
						output: { answer: response },
						summary: "Finished both questions.",
					},
				},
);
const stepOptions = {
	description: "Asks two questions",
	input: z.object({}),
	output: z.object({ answer: z.unknown() }),
	permissions: [],
	interaction: {
		key: "test-steps",
		version: 1,
		data: z.object({ step: z.number() }),
		response: () => z.object({ value: z.string() }),
		prepare: async () => ({
			interaction: {
				title: "First question",
				placement: "inline" as const,
				data: { step: 1 },
			},
		}),
	},
	handler: async ({
		data,
		response,
	}: {
		data: { step: number };
		response: { value: string };
	}) => {
		const result = await stepHandler({ data, response });
		if (result.error) throw new LucidError(result.error);
		return result.data;
	},
};
const stepTool = defineAgentTool({
	...stepOptions,
	key: "test_steps",
	readOnly: true,
});
/** Requires both responses before writing. */
const stepWriteTool = defineAgentTool({
	...stepOptions,
	key: "test_step_write",
});
const skippableHandler = vi.fn(
	async ({ response }: { response: { value: string } | undefined }) => ({
		error: undefined,
		data: {
			output: { value: response?.value ?? "default" },
			summary: "Finished the skippable step.",
		},
	}),
);
const skippableTool = defineAgentTool({
	key: "test_skippable",
	description: "Asks only when told to",
	input: z.object({ ask: z.boolean() }),
	output: z.object({ value: z.string() }),
	permissions: [],
	interaction: {
		key: "test-skippable",
		version: 1,
		data: z.object({}),
		response: () => z.object({ value: z.string() }),
		skippable: true,
		prepare: async ({ input }) =>
			input.ask
				? {
						interaction: {
							title: "Pick a value",
							placement: "inline" as const,
							data: {},
						},
					}
				: { proceed: true as const },
	},
	handler: async ({ response }) => {
		const result = await skippableHandler({ response });
		if (result.error) throw new LucidError(result.error);
		return result.data;
	},
});
const screenHandler = vi.fn(async () => ({
	error: undefined,
	data: { output: { done: true }, summary: "Changed the open document." },
}));
const screenTool = defineAgentTool({
	key: "test_screen",
	description: "Changes the open screen",
	input: z.object({}),
	output: z.object({ done: z.boolean() }),
	permissions: [],
	interaction: {
		key: constants.agent.widgets.screen,
		version: 1,
		data: z.object({ action: z.literal("read") }),
		response: () => z.object({ status: z.literal("done") }),
		prepare: async () => ({
			interaction: {
				title: "Read the screen",
				placement: "composer" as const,
				data: { action: "read" as const },
			},
		}),
	},
	handler: async (args) => {
		const result = await screenHandler(args);
		if (result.error) throw new LucidError(result.error);
		return result.data;
	},
});
const confirmationTool = defineAgentTool({
	key: "test_confirmation",
	label: "save API note",
	description: "A tool that opts in to confirmation",
	permissions: [],
	requiresConfirmation: true,
	input: z.object({}),
	output: z.object({ done: z.boolean() }),
	handler: async (args) => {
		const result = await writeHandler(args);
		if (result.error) throw new LucidError(result.error);
		return result.data;
	},
});
const testAgent = defineAgent({
	key: "test",
	label: "Test Agent",
	description: "Runs tests.",
	features: {
		media: { analyze: false, readFile: false },
		web: { search: false, read: false },
		memory: { read: false },
		subagents: false,
	},
	tools: [
		agentTools.read(),
		writeTool,
		confirmationTool,
		readTool,
		parallelTool,
		selectionTool,
		selectionWriteTool,
		restrictedWriteTool,
		stepTool,
		stepWriteTool,
		skippableTool,
		screenTool,
	],
});
//* Keep optional tool descriptions out of compaction test token budgets.
const webAgent = defineAgent({
	key: "test-web",
	label: "Web Agent",
	description: "Researches the web in tests.",
});
const usage: ModelUsage = {
	model: "test-model",
	tokens: {
		input: {
			text: 1,
			image: 0,
			audio: 0,
			cached: { total: 0, text: 0, image: 0, audio: 0 },
			total: 1,
		},
		output: {
			text: 1,
			image: 0,
			audio: 0,
			reasoning: 0,
			acceptedPrediction: 0,
			rejectedPrediction: 0,
			total: 1,
		},
		total: 2,
	},
	cost: { creditsCharged: "1" },
};
const model = vi.mocked(streamModelTurn);

//* the limits the mocked API reports; tests lower them to reach their thresholds
let inputTokenLimit = 128_000;
let toolLimit = 128;
const start = () =>
	({ type: "start", model: "test-model", inputTokenLimit, toolLimit }) as const;

beforeAll(async () => {
	await testConfig.migrate();
	const config = await testConfig.getConfig();
	const database = await testConfig.getDatabase();
	const tables = await database.client.introspection.getTables();
	if (!tables.some((table) => table.name === "lucid_agent_runs")) {
		await Migration00000014(config.db).up(database.client);
	}
	context = createServiceContext({
		config: {
			...config,
			ai: {
				...config.ai,
				agents: [testAgent, webAgent],
			},
		},
		database,
		translationStore: createTranslationStore({
			defaultLocale: "en",
			bundles: {},
		}),
	});
	userId = (
		await database.client
			.insertInto("lucid_users")
			.values({
				email: "runner@example.test",
				username: "runner",
				secret: "test",
			})
			.returning("id")
			.executeTakeFirstOrThrow()
	).id;
	connectionId = (
		await database.client
			.insertInto("lucid_remote_connections")
			.values({ status: "connected" })
			.returning("id")
			.executeTakeFirstOrThrow()
	).id;
});
afterAll(() => testConfig.destroy());
afterEach(() => vi.restoreAllMocks());
beforeEach(() => {
	livePermissions = [];
	inputTokenLimit = 128_000;
	toolLimit = 128;
	model.mockReset();
	remoteRequest.mockReset();
	writeHandler.mockClear();
	readHandler.mockClear();
	parallelHandler.mockReset();
	parallelHandler.mockImplementation(async ({ input }) => ({
		error: undefined,
		data: { output: input, summary: `Read result ${input.id}.` },
	}));
	vi.mocked(enqueueRun).mockClear();
});

const prepare = async (props?: {
	routineId?: string;
	confirmationMode?: AgentConfirmationMode;
	text?: string;
	agentKey?: string;
}) => {
	const conversation = await insertConversation(context, {
		agentKey: props?.agentKey ?? testAgent.key,
		confirmationMode: props?.confirmationMode,
		userId,
		routineId: props?.routineId,
	});
	if (conversation.error) throw new Error(JSON.stringify(conversation.error));
	const requestId = randomUUID();
	const run = await startRun(context, {
		userId,
		conversationId: conversation.data.id,
		runId: requestId,
		...(props?.routineId
			? {
					routine: {
						id: props.routineId,
						name: "Routine",
						instructions: props.text ?? "Hello",
					},
				}
			: { text: props?.text ?? "Hello" }),
	});
	if (run.error) throw run.error;
	return {
		runId: run.data.runId,
		conversationId: conversation.data.id,
		requestId,
	};
};
const withRunner = (
	runner: Pick<AgentRunnerInstance, "start" | "watch">,
): ServiceContext => ({
	...context,
	agentRunner: { type: "agent-runner", key: "test", ...runner },
});
const reply = (text: string) =>
	model.mockImplementationOnce(async (_ctx, input) => {
		await input.emit(start());
		await input.emit({ type: "text-delta", text });
		return { error: undefined, data: { usage, connectionId } };
	});
const callTool = (call: {
	id: string;
	name: string;
	input: Record<string, unknown>;
}) =>
	model.mockImplementationOnce(async (_ctx, input) => {
		await input.emit(start());
		await input.emit({ type: "tool-call", ...call });
		return { error: undefined, data: { usage, connectionId } };
	});
//* context metadata has separate coverage; omit it from these assertions
const partsOf = async (conversationId: string) => {
	const Messages = new AgentMessagesRepository(context.db);
	const result = await Messages.selectLatest({ conversationId, limit: 20 });
	return result.data?.flatMap((message) =>
		message.parts.filter((part) => part.type !== "context"),
	);
};
/** Matches message text followed by model-only context. */
const sentAs = (text: string) =>
	expect.stringMatching(
		new RegExp(
			`^${text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\n\\n<message_context `,
		),
	);
const resultsOf = async (conversationId: string) => {
	const messages = await getMessages(context, {
		conversationId,
		userId,
		limit: 20,
	});
	if (messages.error) throw messages.error;
	return messages.data.flatMap((message) =>
		message.parts.filter((part) => part.type === "run-result"),
	);
};
const prepareRoutine = async () => {
	const routine = await createRoutine(context, {
		agentKey: testAgent.key,
		userId,
		label: "Check",
		instructions: "Check things.",
		schedule: { cron: "0 9 * * 1", timezone: "UTC" },
		events: [],
		enabled: false,
	});
	if (routine.error) throw routine.error;
	return prepare({ routineId: routine.data.id });
};
const interactionId = async (conversationId: string) => {
	const part = (await partsOf(conversationId))?.findLast(
		(part) => part.type === "widget" && part.interaction?.status === "pending",
	);
	expect(part?.type).toBe("widget");
	return part?.type === "widget" ? (part.interaction?.id ?? "") : "";
};
const notificationOf = async (
	definition: AnyNotificationDefinition,
	key: string,
) => {
	const Notifications = new NotificationsRepository(context.db);
	const Recipients = new NotificationRecipientsRepository(context.db);
	const notification = await Notifications.selectSingle({
		select: ["id", "fingerprint", "resolved_at"],
		where: [
			{ key: "type", operator: "=", value: definition.key },
			{ key: "key", operator: "=", value: key },
		],
	});
	if (!notification.data) return undefined;
	const recipients = await Recipients.selectMultiple({
		select: ["user_id"],
		where: [
			{ key: "notification_id", operator: "=", value: notification.data.id },
		],
	});
	return {
		...notification.data,
		recipients: (recipients.data ?? []).map((row) => row.user_id),
	};
};
const selectRun = async (runId: string) => {
	const Runs = new AgentRunsRepository(context.db);
	const result = await Runs.selectSingle({
		select: ["status", "outcome", "summary", "checkpoint"],
		where: [{ key: "id", operator: "=", value: runId }],
	});
	return result.data;
};

const callTools = (calls: Checkpoint["calls"], text?: string) =>
	model.mockImplementationOnce(async (_context, input) => {
		await input.emit(start());
		if (text) await input.emit({ type: "text-delta", text });
		for (const call of calls) await input.emit({ type: "tool-call", ...call });
		return { error: undefined, data: { usage, connectionId } };
	});
/** Replies with the result, then finishes the routine run in the same turn, as a routine run must. */
const finishRun = (
	input: { outcome: AgentRunOutcome; summary: string },
	id = "finish",
) =>
	model.mockImplementationOnce(async (_context, modelInput) => {
		await modelInput.emit(start());
		await modelInput.emit({ type: "text-delta", text: input.summary });
		await modelInput.emit({
			type: "tool-call",
			id,
			name: "lucid_run_finish",
			input,
		});
		return { error: undefined, data: { usage, connectionId } };
	});
const parallelCall = (id: string, payload?: string) => ({
	id,
	name: parallelTool.key,
	input: { id, ...(payload ? { payload } : {}) },
});

describe("independent read batches", () => {
	test("caps concurrency, saves out-of-order receipts and preserves model order with large results", async () => {
		const prepared = await prepare();
		const gates = Array.from({ length: 4 }, () =>
			Promise.withResolvers<void>(),
		);
		let active = 0;
		let peak = 0;
		parallelHandler.mockImplementation(async ({ input }) => {
			active++;
			peak = Math.max(peak, active);
			await gates[Number(input.id)]?.promise;
			active--;
			return {
				error: undefined,
				data: {
					output: input,
					summary: copy("admin:test.read.summary", {
						data: { id: input.id },
						defaultMessage: "Read result {{id}}.",
					}),
				},
			};
		});
		callTools([
			parallelCall("0"),
			parallelCall("1"),
			parallelCall("2", "x".repeat(32_000)),
			parallelCall("3"),
		]);
		reply("Done");
		const events: AgentStreamEvent[] = [];
		const running = executeRun(context, {
			runId: prepared.runId,
			emit: async (event) => {
				events.push(event);
			},
		});
		await vi.waitFor(() => expect(parallelHandler).toHaveBeenCalledTimes(3));
		expect(active).toBe(3);
		expect(events).toContainEqual(
			expect.objectContaining({
				type: "tool",
				id: "2",
				status: "running",
				summary: parallelTool.label,
			}),
		);
		expect((await selectRun(prepared.runId))?.checkpoint?.parts).toContainEqual(
			expect.objectContaining({
				id: "2",
				status: "pending",
				summary: parallelTool.label,
			}),
		);
		gates[2]?.resolve();
		await vi.waitFor(async () =>
			expect(
				(await selectRun(prepared.runId))?.checkpoint?.parts,
			).toContainEqual(
				expect.objectContaining({
					id: "2",
					status: "complete",
					summary: copy("admin:test.read.summary", {
						data: { id: "2" },
						defaultMessage: "Read result {{id}}.",
					}),
				}),
			),
		);
		const partial = (await selectRun(prepared.runId))?.checkpoint;
		expect(partial?.cursor).toBe(0);
		expect(
			partial?.messages
				.filter((message) => message.role === "tool")
				.map((message) => message.toolCallId),
		).toEqual(["2"]);
		gates[1]?.resolve();
		gates[0]?.resolve();
		await vi.waitFor(() => expect(parallelHandler).toHaveBeenCalledTimes(4));
		gates[3]?.resolve();
		expect(await running).toMatchObject({ data: { status: "completed" } });
		expect(peak).toBe(3);
		const results = model.mock.calls
			.at(-1)?.[1]
			.messages.filter((message) => message.role === "tool");
		expect(results?.map((message) => message.toolCallId)).toEqual([
			"0",
			"1",
			"2",
			"3",
		]);
		expect(results?.[2]?.output).toMatchObject({
			truncated: true,
			toolCallId: "2",
		});
		expect(results?.[0]).toEqual({
			role: "tool",
			toolCallId: "0",
			name: parallelTool.key,
			output: { id: "0" },
		});
		const savedCalls = (await partsOf(prepared.conversationId))?.filter(
			(part) => part.type === "tool",
		);
		expect(savedCalls?.map((part) => [part.id, part.summary])).toEqual(
			["0", "1", "2", "3"].map((id) => [
				id,
				copy("admin:test.read.summary", {
					data: { id },
					defaultMessage: "Read result {{id}}.",
				}),
			]),
		);
		const streamedCalls = events.filter(
			(event) => event.type === "tool" && event.status === "complete",
		);
		expect(streamedCalls).toHaveLength(4);
		for (const part of savedCalls ?? []) {
			expect(streamedCalls).toContainEqual(
				expect.objectContaining({
					id: part.id,
					summary: part.summary,
				}),
			);
		}
		expect(
			(await partsOf(prepared.conversationId))?.find(
				(part) => part.type === "tool" && part.id === "2",
			),
		).toMatchObject({ output: { payload: "x".repeat(32_000) } });
	});

	test("writes and state-dependent reads form sequential boundaries", async () => {
		const prepared = await prepare();
		const trace: string[] = [];
		let active = 0;
		parallelHandler.mockImplementation(async ({ input }) => {
			active++;
			trace.push(`start:${input.id}`);
			await new Promise((resolve) => setTimeout(resolve, 10));
			trace.push(`end:${input.id}`);
			active--;
			return {
				error: undefined,
				data: { output: input, summary: `Read result ${input.id}.` },
			};
		});
		writeHandler.mockImplementationOnce(async () => {
			expect(active).toBe(0);
			trace.push("write");
			return {
				error: undefined,
				data: {
					output: { done: true },
					summary: "Completed the document action.",
				},
			};
		});
		readHandler.mockImplementationOnce(async () => {
			expect(active).toBe(0);
			trace.push("dependent");
			return {
				error: undefined,
				data: {
					output: { done: true },
					summary: "Completed the document action.",
				},
			};
		});
		callTools([
			parallelCall("a"),
			parallelCall("b"),
			{ id: "write", name: writeTool.key, input: {} },
			parallelCall("c"),
			{ id: "dependent", name: readTool.key, input: {} },
			parallelCall("d"),
		]);
		reply("Done");
		expect(await executeRun(context, { runId: prepared.runId })).toMatchObject({
			data: { status: "completed" },
		});
		expect(trace.indexOf("write")).toBeGreaterThan(trace.indexOf("end:a"));
		expect(trace.indexOf("write")).toBeGreaterThan(trace.indexOf("end:b"));
		expect(trace.indexOf("start:c")).toBeGreaterThan(trace.indexOf("write"));
		expect(trace.indexOf("dependent")).toBeGreaterThan(trace.indexOf("end:c"));
		expect(trace.indexOf("start:d")).toBeGreaterThan(
			trace.indexOf("dependent"),
		);
	});

	test("groups exact confirmations, rejects forged decisions and never grants a future call", async () => {
		const prepared = await prepare({ confirmationMode: "confirm-all" });
		callTools([
			parallelCall("a"),
			parallelCall("b"),
			parallelCall("c"),
			parallelCall("future"),
		]);
		expect(await executeRun(context, { runId: prepared.runId })).toMatchObject({
			data: { status: "waiting" },
		});
		expect(parallelHandler).not.toHaveBeenCalled();
		const id = await interactionId(prepared.conversationId);
		const widget = (await selectRun(prepared.runId))?.checkpoint?.pending
			?.widget;
		expect(widget).toMatchObject({
			key: "lucid-tool-confirmation-batch",
			interaction: {
				confirmations: [
					{ toolCallId: "a", input: { id: "a" } },
					{ toolCallId: "b", input: { id: "b" } },
					{ toolCallId: "c", input: { id: "c" } },
				],
			},
		});
		for (const confirmedToolCallIds of [["future"], ["a", "a"]]) {
			expect(
				await executeRun(context, {
					runId: prepared.runId,
					answer: {
						interactionId: id,
						action: "submit",
						response: { confirmedToolCallIds },
						userId,
					},
				}),
			).toMatchObject({ error: { status: 400 } });
		}
		expect(
			await executeRun(context, {
				runId: prepared.runId,
				answer: {
					interactionId: id,
					action: "submit",
					response: { confirmedToolCallIds: ["a", "c"] },
					userId,
				},
			}),
		).toMatchObject({ data: { status: "waiting" } });
		expect(parallelHandler.mock.calls.map(([args]) => args.input.id)).toEqual([
			"a",
			"c",
		]);
		expect(await partsOf(prepared.conversationId)).toContainEqual(
			expect.objectContaining({ id: "b", status: "failed" }),
		);
		reply("Done");
		expect(
			await executeRun(context, {
				runId: prepared.runId,
				answer: {
					interactionId: await interactionId(prepared.conversationId),
					action: "cancel",
					response: {},
					userId,
				},
			}),
		).toMatchObject({ data: { status: "completed" } });
		expect(parallelHandler).toHaveBeenCalledTimes(2);
	});

	test("preflight rejects invalid input and input-dependent permissions before asking", async () => {
		const prepared = await prepare({ confirmationMode: "confirm-all" });
		callTools([
			{ id: "invalid", name: parallelTool.key, input: { id: 123 } },
			parallelCall("restricted"),
			parallelCall("valid"),
		]);
		expect(await executeRun(context, { runId: prepared.runId })).toMatchObject({
			data: { status: "waiting" },
		});
		expect(parallelHandler).not.toHaveBeenCalled();
		const checkpoint = (await selectRun(prepared.runId))?.checkpoint;
		expect(checkpoint?.parts).toEqual(
			expect.arrayContaining([
				expect.objectContaining({ id: "invalid", status: "failed" }),
				expect.objectContaining({ id: "restricted", status: "failed" }),
			]),
		);
		expect(checkpoint?.pending?.widget.interaction.confirmation).toMatchObject({
			input: { id: "valid" },
		});
	});

	test("confirmation does not retain permissions revoked before execution", async () => {
		livePermissions = ["users:create"];
		const prepared = await prepare({ confirmationMode: "confirm-all" });
		callTools([parallelCall("restricted"), parallelCall("allowed")]);
		expect(await executeRun(context, { runId: prepared.runId })).toMatchObject({
			data: { status: "waiting" },
		});
		livePermissions = [];
		reply("Done");
		expect(
			await executeRun(context, {
				runId: prepared.runId,
				answer: {
					interactionId: await interactionId(prepared.conversationId),
					action: "submit",
					response: { confirmedToolCallIds: ["restricted", "allowed"] },
					userId,
				},
			}),
		).toMatchObject({ data: { status: "completed" } });
		expect(parallelHandler.mock.calls.map(([args]) => args.input.id)).toEqual([
			"allowed",
		]);
		expect(await partsOf(prepared.conversationId)).toContainEqual(
			expect.objectContaining({ id: "restricted", status: "failed" }),
		);
	});

	test("disconnect recovery retries only unfinished reads and retains successful siblings of a failure", async () => {
		const prepared = await prepare();
		const controller = new AbortController();
		parallelHandler.mockImplementation(async ({ input, execution }) => {
			if (input.id === "slow") {
				await new Promise<void>((resolve) =>
					execution.signal.addEventListener("abort", () => resolve(), {
						once: true,
					}),
				);
				execution.signal.throwIfAborted();
			}
			if (input.id === "failed") {
				return {
					data: undefined,
					error: {
						type: "basic",
						status: 400,
						message: "Deliberate read failure",
					},
				};
			}
			return {
				error: undefined,
				data: { output: input, summary: `Read result ${input.id}.` },
			};
		});
		callTools([
			parallelCall("slow"),
			parallelCall("failed"),
			parallelCall("fast"),
		]);
		const running = executeRun(context, {
			runId: prepared.runId,
			signal: controller.signal,
			emit: async (event) => {
				if (
					event.type === "tool" &&
					event.id === "fast" &&
					event.status === "complete"
				) {
					controller.abort();
				}
			},
		});
		expect(await running).toMatchObject({ data: { status: "queued" } });
		const partial = (await selectRun(prepared.runId))?.checkpoint;
		expect(partial?.cursor).toBe(0);
		expect(partial?.parts).toEqual(
			expect.arrayContaining([
				expect.objectContaining({ id: "fast", status: "complete" }),
				expect.objectContaining({ id: "failed", status: "failed" }),
				expect.objectContaining({ id: "slow", status: "pending" }),
			]),
		);
		parallelHandler.mockImplementation(async ({ input }) => ({
			error: undefined,
			data: { output: input, summary: `Read result ${input.id}.` },
		}));
		reply("Done");
		expect(await executeRun(context, { runId: prepared.runId })).toMatchObject({
			data: { status: "completed" },
		});
		expect(parallelHandler.mock.calls.map(([args]) => args.input.id)).toEqual([
			"slow",
			"failed",
			"fast",
			"slow",
		]);
		expect(model).toHaveBeenCalledTimes(2);
		expect(
			model.mock.calls
				.at(-1)?.[1]
				.messages.filter((message) => message.role === "tool")
				.map((message) => message.toolCallId),
		).toEqual(["slow", "failed", "fast"]);
	});

	test("lease loss fences old completions and recovery never repeats a saved read or a write", async () => {
		const prepared = await prepare();
		const slow = Promise.withResolvers<void>();
		parallelHandler.mockImplementation(async ({ input }) => {
			if (input.id === "slow") await slow.promise;
			return {
				error: undefined,
				data: { output: input, summary: `Read result ${input.id}.` },
			};
		});
		callTools([
			parallelCall("slow"),
			parallelCall("fast"),
			{ id: "write", name: writeTool.key, input: {} },
		]);
		const running = await executeRun(context, {
			runId: prepared.runId,
			emit: async (event) => {
				if (
					event.type !== "tool" ||
					event.id !== "fast" ||
					event.status !== "complete"
				) {
					return;
				}
				await context.db.kysely
					.updateTable("lucid_agent_runs")
					.set({
						execution_token: randomUUID(),
						lease_expires_at: "2000-01-01T00:00:00.000Z",
					})
					.where("id", "=", prepared.runId)
					.execute();
				slow.resolve();
			},
		});
		expect(running.error?.status).toBe(409);
		expect(writeHandler).not.toHaveBeenCalled();
		expect((await selectRun(prepared.runId))?.checkpoint?.parts).toContainEqual(
			expect.objectContaining({ id: "fast", status: "complete" }),
		);
		parallelHandler.mockImplementation(async ({ input }) => ({
			error: undefined,
			data: { output: input, summary: `Read result ${input.id}.` },
		}));
		reply("Done");
		expect(await executeRun(context, { runId: prepared.runId })).toMatchObject({
			data: { status: "completed" },
		});
		expect(parallelHandler.mock.calls.map(([args]) => args.input.id)).toEqual([
			"slow",
			"fast",
			"slow",
		]);
		expect(writeHandler).toHaveBeenCalledTimes(1);
	});

	test("a step that ignores its slice ending is left behind, and can't write once it finishes", async () => {
		const prepared = await prepare();
		const started = Promise.withResolvers<void>();
		const stuck = Promise.withResolvers<void>();
		parallelHandler.mockImplementation(async ({ input }) => {
			started.resolve();
			await stuck.promise;
			return {
				error: undefined,
				data: { output: input, summary: `Read result ${input.id}.` },
			};
		});
		callTools([parallelCall("stuck")]);
		const job = new AbortController();

		const running = executeRun(context, {
			runId: prepared.runId,
			signal: job.signal,
		});
		await started.promise;
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
		try {
			job.abort();
			await vi.advanceTimersByTimeAsync(constants.agent.leaseMs);
			expect((await running).data?.status).toBe("interrupted");
		} finally {
			vi.useRealTimers();
		}

		stuck.resolve();
		await new Promise((resolve) => setTimeout(resolve, 50));

		const saved = await selectRun(prepared.runId);
		expect(saved?.status).toBe("interrupted");
		expect(saved?.checkpoint?.parts).not.toContainEqual(
			expect.objectContaining({ id: "stuck", status: "complete" }),
		);
	});

	test("a steer waits for started reads and skips every unstarted call", async () => {
		const prepared = await prepare();
		parallelHandler.mockImplementation(async ({ input }) => {
			if (input.id === "a") {
				await submitInput(context, {
					conversationId: prepared.conversationId,
					userId,
					inputId: randomUUID(),
					text: "Change direction",
					delivery: { kind: "steer", targetRunId: prepared.runId },
					dispatch: false,
				});
			}
			return {
				error: undefined,
				data: { output: input, summary: `Read result ${input.id}.` },
			};
		});
		callTools([
			parallelCall("a"),
			parallelCall("b"),
			parallelCall("c"),
			parallelCall("unstarted"),
			{ id: "write", name: writeTool.key, input: {} },
		]);
		reply("Changed direction");
		expect(await executeRun(context, { runId: prepared.runId })).toMatchObject({
			data: { status: "completed" },
		});
		expect(parallelHandler).toHaveBeenCalledTimes(3);
		expect(writeHandler).not.toHaveBeenCalled();
		expect(await partsOf(prepared.conversationId)).toEqual(
			expect.arrayContaining([
				expect.objectContaining({ id: "a", status: "complete" }),
				expect.objectContaining({ id: "b", status: "complete" }),
				expect.objectContaining({ id: "c", status: "complete" }),
				expect.objectContaining({ id: "unstarted", status: "skipped" }),
				expect.objectContaining({ id: "write", status: "skipped" }),
			]),
		);
	});
});

describe("agent runner", () => {
	test.each(["chat", "routine"] as const)(
		"tool descriptions receive %s context",
		(mode) => {
			const setup = resolveRunSetup(context, {
				agent: testAgent,
				aiAccess: aiAccessFeatureSchema.options,
				authority: {
					principal: { type: "user", userId },
					permissions: livePermissions,
					superAdmin: false,
				},
				mode,
				hasHistory: false,
			});
			expect(
				setup.definitions.find((tool) => tool.name === readTool.key)
					?.description,
			).toBe(`Read in ${mode} mode`);
			expect(
				setup.definitions.some((tool) => tool.name === "lucid_progress_share"),
			).toBe(true);
		},
	);

	test.each([
		{ tool: confirmationTool, override: undefined, waits: true },
		{ tool: confirmationTool, override: false, waits: false },
		{ tool: writeTool, override: true, waits: true },
		{ tool: writeTool, override: undefined, waits: false },
	])(
		"routine confirmation for $tool.key with override $override",
		async ({ tool, override, waits }) => {
			const routine = await createRoutine(context, {
				agentKey: testAgent.key,
				userId,
				label: "Confirmation policy",
				instructions: "Write a note",
				schedule: { cron: "0 9 * * 1", timezone: "UTC" },
				events: [],
				enabled: false,
				toolSettings:
					override === undefined
						? {}
						: { [tool.key]: { requiresConfirmation: override } },
			});
			if (routine.error) throw routine.error;
			expect(
				(await getRoutine(context, { id: routine.data.id, userId })).data
					?.toolSettings,
			).toEqual(
				override === undefined
					? {}
					: { [tool.key]: { requiresConfirmation: override } },
			);
			const prepared = await prepare({
				routineId: routine.data.id,
				confirmationMode: "automatic",
			});
			callTool({ id: "routine-policy", name: tool.key, input: {} });
			finishRun({ outcome: "done", summary: "Written" });
			expect(
				await executeRun(context, { runId: prepared.runId }),
			).toMatchObject({
				data: { status: waits ? "waiting" : "completed" },
			});
			if (waits) {
				expect(writeHandler).not.toHaveBeenCalled();
				expect(
					await executeRun(context, {
						runId: prepared.runId,
						answer: {
							interactionId: await interactionId(prepared.conversationId),
							action: "submit",
							response: {},
							userId,
						},
					}),
				).toMatchObject({ data: { status: "completed" } });
			}
			expect(writeHandler).toHaveBeenCalledOnce();
		},
	);

	test("routine settings apply to follow-ups and edits leave a pending confirmation intact", async () => {
		const routine = await createRoutine(context, {
			agentKey: testAgent.key,
			userId,
			label: "Snapshot policy",
			instructions: "Write",
			schedule: { cron: "0 9 * * 1", timezone: "UTC" },
			events: [],
			enabled: false,
			toolSettings: { [writeTool.key]: { requiresConfirmation: true } },
		});
		if (routine.error) throw routine.error;
		const prepared = await prepare({ routineId: routine.data.id });
		callTool({ id: "snapshot", name: writeTool.key, input: {} });
		expect(await executeRun(context, { runId: prepared.runId })).toMatchObject({
			data: { status: "waiting" },
		});
		expect(
			(
				await updateRoutine(context, {
					id: routine.data.id,
					userId,
					toolSettings: {},
				})
			).error,
		).toBeUndefined();
		expect((await selectRun(prepared.runId))?.checkpoint?.routineTools).toEqual(
			{ [writeTool.key]: { requiresConfirmation: true } },
		);
		expect(
			(
				await updateConversation(context, {
					id: prepared.conversationId,
					userId,
					confirmationMode: "automatic",
				})
			).error?.status,
		).toBe(400);
		finishRun({ outcome: "done", summary: "Denied" });
		await executeRun(context, {
			runId: prepared.runId,
			answer: {
				interactionId: await interactionId(prepared.conversationId),
				action: "cancel",
				response: {},
				userId,
			},
		});
		expect(writeHandler).not.toHaveBeenCalled();
		const followup = await startRun(context, {
			conversationId: prepared.conversationId,
			userId,
			text: "Try again",
			runId: randomUUID(),
		});
		if (followup.error) throw followup.error;
		expect((await selectRun(followup.data.runId))?.checkpoint).toMatchObject({
			confirmationMode: "tool-defaults",
			routineTools: {},
		});
		callTool({ id: "followup", name: writeTool.key, input: {} });
		reply("Done");
		expect(
			await executeRun(context, { runId: followup.data.runId }),
		).toMatchObject({ data: { status: "completed" } });
		expect(writeHandler).toHaveBeenCalledOnce();
	});

	test("routine overrides cannot bypass an interactive tool's request", async () => {
		const routine = await createRoutine(context, {
			agentKey: testAgent.key,
			userId,
			label: "Interactive policy",
			instructions: "Select",
			schedule: { cron: "0 9 * * 1", timezone: "UTC" },
			events: [],
			enabled: false,
			toolSettings: { [selectionTool.key]: { requiresConfirmation: false } },
		});
		if (routine.error) throw routine.error;
		const prepared = await prepare({ routineId: routine.data.id });
		callTool({ id: "interactive-policy", name: selectionTool.key, input: {} });
		expect(await executeRun(context, { runId: prepared.runId })).toMatchObject({
			data: { status: "waiting" },
		});
		expect(
			(await selectRun(prepared.runId))?.checkpoint?.pending?.widget.key,
		).toBe(selectionTool.interaction?.key);
	});

	test.each([
		{ mode: "tool-defaults", tool: writeTool, waits: false },
		{ mode: "tool-defaults", tool: confirmationTool, waits: true },
		{ mode: "automatic", tool: confirmationTool, waits: false },
		{ mode: "confirm-all", tool: writeTool, waits: true },
		{ mode: "confirm-all", tool: readTool, waits: true },
	] as const)("$mode applies to $tool.key", async ({ mode, tool, waits }) => {
		const handler = tool === readTool ? readHandler : writeHandler;
		const prepared = await prepare({ confirmationMode: mode });
		callTool({ id: "policy", name: tool.key, input: {} });
		reply("Done");
		expect(await executeRun(context, { runId: prepared.runId })).toMatchObject({
			data: { status: waits ? "waiting" : "completed" },
		});
		if (!waits) return;
		expect(handler).not.toHaveBeenCalled();
		expect(
			(await selectRun(prepared.runId))?.checkpoint?.pending?.widget.interaction
				.title,
		).toEqual(tool.label);
		const id = await interactionId(prepared.conversationId);
		expect(
			await executeRun(context, {
				runId: prepared.runId,
				answer: { interactionId: id, action: "submit", response: {}, userId },
			}),
		).toMatchObject({ data: { status: "completed" } });
		expect(handler).toHaveBeenCalledOnce();
	});

	test("denial skips execution and a chat policy change only affects later runs", async () => {
		const prepared = await prepare({ confirmationMode: "confirm-all" });
		const AgentConversations = new AgentConversationsRepository(context.db);
		await AgentConversations.updateSingle({
			where: [{ key: "id", operator: "=", value: prepared.conversationId }],
			data: { confirmation_mode: "automatic" },
		});
		callTool({ id: "denied", name: writeTool.key, input: {} });
		expect(await executeRun(context, { runId: prepared.runId })).toMatchObject({
			data: { status: "waiting" },
		});
		reply("Canceled");
		expect(
			await executeRun(context, {
				runId: prepared.runId,
				answer: {
					interactionId: await interactionId(prepared.conversationId),
					action: "cancel",
					response: {},
					userId,
				},
			}),
		).toMatchObject({ data: { status: "completed" } });
		expect(writeHandler).not.toHaveBeenCalled();
		expect(await partsOf(prepared.conversationId)).toContainEqual(
			expect.objectContaining({
				type: "tool",
				id: "denied",
				output: { error: context.translate("server:agent.tool.denied") },
			}),
		);
		const next = await startRun(context, {
			conversationId: prepared.conversationId,
			userId,
			text: "Continue",
			runId: randomUUID(),
		});
		if (next.error) throw next.error;
		expect(
			(await selectRun(next.data.runId))?.checkpoint?.confirmationMode,
		).toBe("automatic");
	});

	test("only the person the run acts for can respond", async () => {
		const prepared = await prepare({ confirmationMode: "tool-defaults" });
		callTool({ id: "confirmation", name: confirmationTool.key, input: {} });
		await executeRun(context, { runId: prepared.runId });
		const otherUserId = (
			await context.db.kysely
				.insertInto("lucid_users")
				.values({
					email: "other-responder@example.test",
					username: "other-responder",
					secret: "test",
				})
				.returning("id")
				.executeTakeFirstOrThrow()
		).id;
		expect(
			await executeRun(context, {
				runId: prepared.runId,
				answer: {
					interactionId: await interactionId(prepared.conversationId),
					action: "submit",
					response: {},
					userId: otherUserId,
				},
			}),
		).toMatchObject({ error: { status: 403 } });
		expect(writeHandler).not.toHaveBeenCalled();
		expect((await selectRun(prepared.runId))?.status).toBe("waiting");
	});

	test("an interactive write collects validated input and confirmation in one submission", async () => {
		prepareSelection.mockClear();
		selectedHandler.mockClear();
		const prepared = await prepare({ confirmationMode: "confirm-all" });
		callTool({ id: "combined", name: selectionWriteTool.key, input: {} });
		expect(await executeRun(context, { runId: prepared.runId })).toMatchObject({
			data: { status: "waiting" },
		});
		const pending = (await selectRun(prepared.runId))?.checkpoint?.pending;
		expect(pending?.widget.interaction.confirmation?.toolKey).toBe(
			selectionWriteTool.key,
		);
		const id = await interactionId(prepared.conversationId);
		expect(
			await executeRun(context, {
				runId: prepared.runId,
				answer: {
					interactionId: id,
					action: "submit",
					response: { id: 99 },
					userId,
				},
			}),
		).toMatchObject({ error: { status: 400 } });
		expect(selectedHandler).not.toHaveBeenCalled();
		reply("Saved");
		expect(
			await executeRun(context, {
				runId: prepared.runId,
				answer: {
					interactionId: id,
					action: "submit",
					response: { id: 1 },
					userId,
				},
			}),
		).toMatchObject({ data: { status: "completed" } });
		expect(prepareSelection).toHaveBeenCalledOnce();
		expect(selectedHandler).toHaveBeenCalledOnce();
	});

	test("streams text, persists it and bills one call across a repeated submission", async () => {
		const prepared = await prepare();
		reply("Done.");
		const events: AgentStreamEvent[] = [];
		expect(
			await executeRun(context, {
				runId: prepared.runId,
				emit: async (event) => {
					events.push(event);
				},
			}),
		).toMatchObject({ data: { status: "completed" } });
		expect(events).toContainEqual(
			expect.objectContaining({ type: "text-delta", text: "Done." }),
		);
		expect(model.mock.calls[0]?.[1].actor).toEqual({
			type: "user",
			id: userId,
		});
		expect(model.mock.calls[0]?.[1].tools.map((tool) => tool.name)).toEqual(
			expect.arrayContaining([
				"lucid_collections_list",
				"lucid_collections_describe",
				"lucid_documents_find",
				"lucid_documents_get",
				"test_read",
			]),
		);

		const replay = await startRun(context, {
			userId,
			conversationId: prepared.conversationId,
			text: "Hello",
			runId: prepared.requestId,
		});
		expect(replay.error).toBeUndefined();
		await executeRun(context, { runId: prepared.runId });
		expect(model).toHaveBeenCalledTimes(1);
		expect(await partsOf(prepared.conversationId)).toContainEqual({
			type: "text",
			text: "Done.",
		});
		const AiGenerations = new AiGenerationsRepository(context.db);
		const costs = await AiGenerations.usageByRuns([prepared.runId]);
		expect(costs.data).toMatchObject([{ model_calls: 1, credits: 1 }]);
	});

	test("shares multiple progress updates and continues the same chat run", async () => {
		const prepared = await prepare();
		callTool({
			id: "progress-1",
			name: "lucid_progress_share",
			input: { message: "I found the relevant pages." },
		});
		callTool({
			id: "progress-2",
			name: "lucid_progress_share",
			input: { message: "I checked their current status." },
		});
		reply("Here is the result.");

		const events: AgentStreamEvent[] = [];
		expect(
			await executeRun(context, {
				runId: prepared.runId,
				emit: async (event) => {
					events.push(event);
				},
			}),
		).toMatchObject({ data: { status: "completed" } });
		expect(model).toHaveBeenCalledTimes(3);
		expect(events.filter((event) => event.type === "start")).toHaveLength(3);
		expect(
			events.filter(
				(event) => event.type === "tool" && event.status === "complete",
			),
		).toMatchObject([
			{
				key: "lucid_progress_share",
				summary: copy.literal("I found the relevant pages."),
			},
			{
				key: "lucid_progress_share",
				summary: copy.literal("I checked their current status."),
			},
		]);

		const messages = new AgentMessagesRepository(context.db);
		const saved = await messages.selectLatest({
			conversationId: prepared.conversationId,
			limit: 10,
		});
		expect(
			saved.data
				?.toReversed()
				.map((message) =>
					message.parts.filter((part) => part.type !== "context"),
				),
		).toMatchObject([
			[{ type: "text", text: "Hello" }],
			[
				{
					type: "tool",
					input: { message: "I found the relevant pages." },
					summary: copy.literal("I found the relevant pages."),
					status: "complete",
				},
			],
			[
				{
					type: "tool",
					input: { message: "I checked their current status." },
					summary: copy.literal("I checked their current status."),
					status: "complete",
				},
			],
			[{ type: "text", text: "Here is the result." }],
		]);
	});

	test("shares progress in a routine and continues to its reply and recorded outcome", async () => {
		const prepared = await prepareRoutine();
		callTool({
			id: "progress",
			name: "lucid_progress_share",
			input: { message: "I found the relevant pages." },
		});
		finishRun({ outcome: "done", summary: "Here is the result." });

		expect(await executeRun(context, { runId: prepared.runId })).toMatchObject({
			data: { status: "completed" },
		});
		expect(model).toHaveBeenCalledTimes(2);
		expect(await partsOf(prepared.conversationId)).toEqual(
			expect.arrayContaining([
				expect.objectContaining({
					key: "lucid_progress_share",
					status: "complete",
					summary: copy.literal("I found the relevant pages."),
					output: { shared: true },
				}),
				{ type: "text", text: "Here is the result." },
			]),
		);
		expect(await selectRun(prepared.runId)).toMatchObject({
			outcome: "done",
			summary: "Here is the result.",
		});
	});

	test("a saved inline interaction rejects invalid choices and resumes without repeating preparation", async () => {
		prepareSelection.mockClear();
		selectedHandler.mockClear();
		const prepared = await prepare();
		callTool({ id: "choose", name: "test_select", input: {} });
		expect(await executeRun(context, { runId: prepared.runId })).toMatchObject({
			data: { status: "waiting" },
		});
		const id = await interactionId(prepared.conversationId);
		expect(
			await executeRun(context, {
				runId: prepared.runId,
				answer: {
					action: "submit",
					interactionId: id,
					response: { id: 99 },
					userId,
				},
			}),
		).toMatchObject({ error: { status: 400 } });
		expect(selectedHandler).not.toHaveBeenCalled();
		expect((await selectRun(prepared.runId))?.status).toBe("waiting");
		reply("Selected");
		const events: AgentStreamEvent[] = [];
		expect(
			await executeRun(context, {
				runId: prepared.runId,
				answer: {
					action: "submit",
					interactionId: id,
					response: { id: 2 },
					userId,
				},
				emit: async (event) => {
					events.push(event);
				},
			}),
		).toMatchObject({ data: { status: "completed" } });
		expect(prepareSelection).toHaveBeenCalledTimes(1);
		expect(selectedHandler).toHaveBeenCalledWith({ id: 2 });
		expect(events).toContainEqual(
			expect.objectContaining({
				type: "widget",
				interaction: expect.objectContaining({
					id,
					status: "answered",
					response: { id: 2 },
				}),
			}),
		);
		expect(model.mock.calls.at(-1)?.[1].messages).toContainEqual(
			expect.objectContaining({
				role: "tool",
				toolCallId: "choose",
				output: { id: 2 },
			}),
		);
		await executeRun(context, {
			runId: prepared.runId,
			answer: {
				action: "submit",
				interactionId: id,
				response: { id: 2 },
				userId,
			},
		});
		expect(selectedHandler).toHaveBeenCalledTimes(1);
	});

	test("a write tool collects its input and executes on submission", async () => {
		prepareSelection.mockClear();
		selectedHandler.mockClear();
		const prepared = await prepare();
		callTool({ id: "choose-write", name: "test_select_write", input: {} });
		await executeRun(context, { runId: prepared.runId });
		const id = await interactionId(prepared.conversationId);
		expect(selectedHandler).not.toHaveBeenCalled();

		expect(
			await executeRun(context, {
				runId: prepared.runId,
				answer: {
					interactionId: id,
					action: "submit",
					response: { id: 99 },
					userId,
				},
			}),
		).toMatchObject({ error: { status: 400 } });
		expect(selectedHandler).not.toHaveBeenCalled();
		reply("Saved");
		expect(
			await executeRun(context, {
				runId: prepared.runId,
				answer: {
					interactionId: id,
					action: "submit",
					response: { id: 1 },
					userId,
				},
			}),
		).toMatchObject({ data: { status: "completed" } });
		expect(prepareSelection).toHaveBeenCalledTimes(1);
		expect(selectedHandler).toHaveBeenCalledOnce();
		expect(selectedHandler).toHaveBeenCalledWith({ id: 1 });
		expect(
			(await partsOf(prepared.conversationId))?.filter(
				(part) => part.type === "widget",
			),
		).toHaveLength(1);
	});

	test.each(["test_select", "test_select_write"])(
		"canceling %s does not require valid form input or execute its handler",
		async (name) => {
			selectedHandler.mockClear();
			const prepared = await prepare();
			callTool({ id: "canceled", name, input: {} });
			await executeRun(context, { runId: prepared.runId });
			const id = await interactionId(prepared.conversationId);
			reply("Canceled");
			expect(
				await executeRun(context, {
					runId: prepared.runId,
					answer: { interactionId: id, action: "cancel", response: {}, userId },
				}),
			).toMatchObject({ data: { status: "completed" } });
			expect(selectedHandler).not.toHaveBeenCalled();
			expect(await partsOf(prepared.conversationId)).toContainEqual(
				expect.objectContaining({
					type: "widget",
					interaction: expect.objectContaining({ id, status: "canceled" }),
				}),
			);
		},
	);

	test("an accepted response survives interruption before the handler starts", async () => {
		prepareSelection.mockClear();
		selectedHandler.mockClear();
		const prepared = await prepare();
		callTool({ id: "choose", name: "test_select", input: {} });
		await executeRun(context, { runId: prepared.runId });
		const abort = new AbortController();
		await executeRun(context, {
			runId: prepared.runId,
			signal: abort.signal,
			answer: {
				interactionId: await interactionId(prepared.conversationId),
				action: "submit",
				response: { id: 1 },
				userId,
			},
			emit: async (event) => {
				if (
					event.type === "widget" &&
					event.interaction?.status === "answered"
				) {
					abort.abort();
				}
			},
		});
		expect(selectedHandler).not.toHaveBeenCalled();
		reply("Selected after recovery");
		expect(await executeRun(context, { runId: prepared.runId })).toMatchObject({
			data: { status: "completed" },
		});
		expect(selectedHandler).toHaveBeenCalledWith({ id: 1 });
		expect(prepareSelection).toHaveBeenCalledTimes(1);
	});

	test("concurrent submissions resolve an interaction once", async () => {
		prepareSelection.mockClear();
		selectedHandler.mockClear();
		const prepared = await prepare();
		callTool({ id: "choose", name: "test_select", input: {} });
		await executeRun(context, { runId: prepared.runId });
		const answer = {
			interactionId: await interactionId(prepared.conversationId),
			action: "submit" as const,
			response: { id: 2 },
			userId,
		};
		reply("Selected once");
		const results = await Promise.all([
			executeRun(context, { runId: prepared.runId, answer }),
			executeRun(context, { runId: prepared.runId, answer }),
		]);
		expect(
			results.filter((result) => result.data?.status === "completed"),
		).toHaveLength(1);
		expect(selectedHandler).toHaveBeenCalledOnce();
	});

	test("pauses for a question and continues with the answer", async () => {
		const prepared = await prepare();
		callTool({
			id: "q1",
			name: "lucid_user_ask",
			input: { question: "Which color?", options: ["Blue", "Red"] },
		});
		const events: AgentStreamEvent[] = [];
		expect(
			await executeRun(context, {
				runId: prepared.runId,
				emit: async (event) => {
					events.push(event);
				},
			}),
		).toMatchObject({ data: { status: "waiting" } });
		expect(events).toContainEqual(
			expect.objectContaining({ type: "widget", key: "lucid-question" }),
		);
		expect(await partsOf(prepared.conversationId)).toContainEqual(
			expect.objectContaining({ type: "widget", key: "lucid-question" }),
		);
		expect(
			(await executeRun(context, { runId: prepared.runId })).error?.status,
		).toBe(409);

		reply("Blue it is.");
		expect(
			await executeRun(context, {
				runId: prepared.runId,
				answer: {
					interactionId: await interactionId(prepared.conversationId),
					action: "submit",
					response: { answer: "Blue" },
					userId,
				},
			}),
		).toMatchObject({ data: { status: "completed" } });
		expect(model.mock.calls[1]?.[1].messages).toContainEqual({
			role: "tool",
			toolCallId: "q1",
			name: "lucid_user_ask",
			output: { answer: "Blue" },
		});
	});

	test("tells the run's user about an unanswered question after a short wait and clears it once answered", async () => {
		const prepared = await prepare();
		callTool({
			id: "q1",
			name: "lucid_user_ask",
			input: { question: "Which color?", options: ["Blue", "Red"] },
		});
		expect(await executeRun(context, { runId: prepared.runId })).toMatchObject({
			data: { status: "waiting" },
		});
		const key = agentNotificationKeys.input(prepared.conversationId);

		//* someone still in the chat has time to answer first
		await notifyWaitingRuns(context);
		expect(await notificationOf(inputNeededNotification, key)).toBeUndefined();

		const Runs = new AgentRunsRepository(context.db);
		await Runs.updateSingle({
			data: {
				updated_at: new Date(
					Date.now() - constants.agent.inputNotifyDelayMs - 1_000,
				).toISOString(),
			},
			where: [{ key: "id", operator: "=", value: prepared.runId }],
		});
		await notifyWaitingRuns(context);
		const question = await interactionId(prepared.conversationId);
		expect(await notificationOf(inputNeededNotification, key)).toMatchObject({
			fingerprint: question,
			resolved_at: null,
			recipients: [userId],
		});

		reply("Blue it is.");
		expect(
			await executeRun(context, {
				runId: prepared.runId,
				answer: {
					interactionId: question,
					action: "submit",
					response: { answer: "Blue" },
					userId,
				},
			}),
		).toMatchObject({ data: { status: "completed" } });
		expect(
			(await notificationOf(inputNeededNotification, key))?.resolved_at,
		).not.toBeNull();
	});

	test.each(["chat", "routine"])(
		"a write runs once as its user in a %s without requesting input",
		async (mode) => {
			let routineId: string | undefined;
			if (mode === "routine") {
				const routine = await createRoutine(context, {
					agentKey: testAgent.key,
					userId,
					label: "Automatic write",
					toolSettings: {
						[confirmationTool.key]: { requiresConfirmation: false },
					},
					instructions: "Write a note.",
					schedule: { cron: "0 9 * * 1", timezone: "UTC" },
					events: [],
					enabled: false,
				});
				if (routine.error) throw routine.error;
				routineId = routine.data.id;
			}
			const prepared = await prepare({
				routineId,
				confirmationMode: mode === "routine" ? "confirm-all" : "automatic",
			});
			callTool({
				id: "automatic",
				name: mode === "routine" ? confirmationTool.key : writeTool.key,
				input: {},
			});
			if (mode === "routine") {
				finishRun({ outcome: "done", summary: "Written" });
			} else {
				reply("Written");
			}
			expect(
				await executeRun(context, { runId: prepared.runId }),
			).toMatchObject({
				data: { status: "completed" },
			});
			await executeRun(context, { runId: prepared.runId });
			expect(writeHandler).toHaveBeenCalledOnce();
			expect(writeHandler).toHaveBeenCalledWith(
				expect.objectContaining({
					execution: expect.objectContaining({
						authority: expect.objectContaining({
							principal: { type: "user", userId },
						}),
						operationId: `${prepared.runId}:automatic`,
					}),
				}),
			);
			expect(
				(await partsOf(prepared.conversationId))?.some(
					(part) => part.type === "widget",
				),
			).toBe(false);
		},
	);

	test("writes enforce input-dependent permissions", async () => {
		const prepared = await prepare();
		callTool({
			id: "restricted",
			name: restrictedWriteTool.key,
			input: {},
		});
		reply("Not permitted");
		await executeRun(context, { runId: prepared.runId });
		expect(writeHandler).not.toHaveBeenCalled();
		expect(await partsOf(prepared.conversationId)).toContainEqual(
			expect.objectContaining({
				type: "tool",
				id: "restricted",
				status: "failed",
			}),
		);
	});

	test("an uncertain write is never executed again on recovery", async () => {
		const prepared = await prepare();
		const update = AgentRunsRepository.prototype.updateWithToken;
		const fail = vi
			.spyOn(AgentRunsRepository.prototype, "updateWithToken")
			.mockImplementation(function (this: AgentRunsRepository, props) {
				if (writeHandler.mock.calls.length && !props.checkpoint.inFlightWrite) {
					throw new LucidError({ message: "Lost write outcome" });
				}
				return update.call(this, props);
			});
		callTool({ id: "uncertain", name: writeTool.key, input: {} });
		await expect(
			executeRun(context, { runId: prepared.runId }),
		).rejects.toThrow("Lost write outcome");
		fail.mockRestore();
		const AgentRuns = new AgentRunsRepository(context.db);
		await AgentRuns.transition({
			runId: prepared.runId,
			from: ["running"],
			status: "interrupted",
			now: new Date().toISOString(),
		});
		expect((await selectRun(prepared.runId))?.checkpoint?.inFlightWrite).toBe(
			"uncertain",
		);
		expect(await executeRun(context, { runId: prepared.runId })).toMatchObject({
			data: { status: "failed" },
		});
		expect(writeHandler).toHaveBeenCalledOnce();
	});

	test("starting another run leaves active and interrupted runs intact", async () => {
		const prepared = await prepare();
		const next = {
			userId,
			conversationId: prepared.conversationId,
			text: "Try something else",
			runId: randomUUID(),
		};
		expect(await startRun(context, next)).toMatchObject({
			error: { status: 409 },
		});
		model.mockImplementationOnce(async () => ({
			data: undefined,
			error: { type: "basic", status: 502 },
		}));
		expect(await executeRun(context, { runId: prepared.runId })).toMatchObject({
			data: { status: "interrupted" },
		});
		expect(await startRun(context, next)).toMatchObject({
			error: { status: 409 },
		});
		expect((await selectRun(prepared.runId))?.status).toBe("interrupted");
	});

	test("hands a disconnected run to the queue and asks the model again", async () => {
		const prepared = await prepare();
		const disconnect = new AbortController();
		model.mockImplementationOnce(async (_ctx, input) => {
			await input.emit({ type: "text-delta", text: "Part" });
			disconnect.abort();
			return { data: undefined, error: { type: "basic", status: 502 } };
		});
		expect(
			await executeRun(context, {
				runId: prepared.runId,
				signal: disconnect.signal,
			}),
		).toMatchObject({ data: { status: "queued" } });
		expect(enqueueRun).toHaveBeenCalledWith(expect.anything(), {
			runId: prepared.runId,
			userId,
		});

		reply("Whole answer.");
		expect(await executeRun(context, { runId: prepared.runId })).toMatchObject({
			data: { status: "completed" },
		});
		expect(model.mock.calls[1]?.[1].requestId).not.toBe(
			model.mock.calls[0]?.[1].requestId,
		);
	});

	test("keeps a routine working until it finishes with a summary", async () => {
		const prepared = await prepareRoutine();
		reply("Looking into it.");
		finishRun({ outcome: "done", summary: "Everything checked." }, "f1");
		expect(await executeRun(context, { runId: prepared.runId })).toMatchObject({
			data: { status: "completed" },
		});
		expect(model).toHaveBeenCalledTimes(2);
		expect(model.mock.calls[1]?.[1].messages).toContainEqual(
			expect.objectContaining({
				role: "user",
				content: expect.stringContaining("lucid_run_finish"),
			}),
		);
		expect(await selectRun(prepared.runId)).toMatchObject({
			outcome: "done",
			summary: "Everything checked.",
		});
		const messages = await getMessages(context, {
			conversationId: prepared.conversationId,
			userId,
			limit: 20,
		});
		//* the result shows on the routine request, which shares the run's id
		expect(messages.data?.[0]?.id).toBe(prepared.runId);
		expect(messages.data?.[0]?.parts.at(-1)).toEqual({
			type: "run-result",
			outcome: "done",
			summary: "Everything checked.",
			finishedAt: expect.any(String),
		});
	});

	test("a routine must reply with its result before it can finish", async () => {
		const prepared = await prepareRoutine();
		callTool({
			id: "early",
			name: "lucid_run_finish",
			input: { outcome: "done", summary: "Checked." },
		});
		finishRun({ outcome: "done", summary: "Checked." });
		expect(
			(await executeRun(context, { runId: prepared.runId })).data?.status,
		).toBe("completed");
		expect(model).toHaveBeenCalledTimes(2);
		expect(await partsOf(prepared.conversationId)).toContainEqual(
			expect.objectContaining({ type: "tool", id: "early", status: "failed" }),
		);
	});

	test("a completion request skips following tools, including after recovery", async () => {
		const prepared = await prepareRoutine();
		callTools(
			[
				{
					id: "finish",
					name: "lucid_run_finish",
					input: { outcome: "needs_review", summary: "Please check this." },
				},
				{ id: "trailing", name: writeTool.key, input: {} },
			],
			"Please check this.",
		);
		expect(
			(await executeRun(context, { runId: prepared.runId })).data?.status,
		).toBe("completed");
		expect(writeHandler).not.toHaveBeenCalled();
		expect(await partsOf(prepared.conversationId)).toContainEqual(
			expect.objectContaining({
				type: "tool",
				id: "trailing",
				status: "skipped",
			}),
		);
		const finished = await selectRun(prepared.runId);
		if (!finished?.checkpoint) throw new Error("Missing checkpoint");
		const Runs = new AgentRunsRepository(context.db);
		await Runs.updateSingle({
			where: [{ key: "id", operator: "=", value: prepared.runId }],
			data: {
				status: "queued",
				checkpoint: {
					...finished.checkpoint,
					parts: finished.checkpoint.parts.filter(
						(part) => !(part.type === "tool" && part.id === "trailing"),
					),
					cursor: 1,
				},
			},
		});
		expect(
			(await executeRun(context, { runId: prepared.runId })).data?.status,
		).toBe("completed");
		expect(writeHandler).not.toHaveBeenCalled();
		expect(model).toHaveBeenCalledTimes(1);
	});

	test("a failed completion commit publishes no result and can recover", async () => {
		const prepared = await prepareRoutine();
		finishRun({ outcome: "done", summary: "Finished safely." });
		const update = AgentRunsRepository.prototype.updateWithToken;
		const persistence = vi
			.spyOn(AgentRunsRepository.prototype, "updateWithToken")
			.mockImplementation(async function (this: AgentRunsRepository, props) {
				if (props.status === "completed") {
					throw new Error("Commit interrupted");
				}
				return update.call(this, props);
			});
		const events: AgentStreamEvent[] = [];
		try {
			expect(
				(
					await executeRun(context, {
						runId: prepared.runId,
						emit: async (event) => {
							events.push(event);
						},
					})
				).data?.status,
			).toBe("interrupted");
		} finally {
			persistence.mockRestore();
		}
		expect(events.some((event) => event.type === "run-result")).toBe(false);
		expect(await resultsOf(prepared.conversationId)).toEqual([]);
		expect(
			(await executeRun(context, { runId: prepared.runId })).data?.status,
		).toBe("completed");
		expect(model).toHaveBeenCalledTimes(1);
		expect(await resultsOf(prepared.conversationId)).toEqual([
			{
				type: "run-result",
				outcome: "done",
				summary: "Finished safely.",
				finishedAt: expect.any(String),
			},
		]);
	});

	test("invalid completion input remains a failed tool call until a valid finish", async () => {
		const prepared = await prepareRoutine();
		callTool({
			id: "invalid",
			name: "lucid_run_finish",
			input: { outcome: "done", summary: "   " },
		});
		finishRun(
			{ outcome: "nothing_to_report", summary: "No changes needed." },
			"valid",
		);
		expect(
			(await executeRun(context, { runId: prepared.runId })).data?.status,
		).toBe("completed");
		expect(await partsOf(prepared.conversationId)).toContainEqual(
			expect.objectContaining({
				type: "tool",
				id: "invalid",
				status: "failed",
			}),
		);
		expect(await resultsOf(prepared.conversationId)).toEqual([
			{
				type: "run-result",
				outcome: "nothing_to_report",
				summary: "No changes needed.",
				finishedAt: expect.any(String),
			},
		]);
	});

	test("a routine that replies but never finishes is done once its nudges run out", async () => {
		const prepared = await prepareRoutine();
		reply("3 + 4 = 7.");
		reply("The sum is 7.");
		reply("The sum is 7.");
		expect(await executeRun(context, { runId: prepared.runId })).toMatchObject({
			data: { status: "completed" },
		});
		expect(model).toHaveBeenCalledTimes(3);
		expect(model.mock.calls[1]?.[1].messages).toContainEqual(
			expect.objectContaining({ role: "user", content: routineFinishReminder }),
		);
		expect(await selectRun(prepared.runId)).toMatchObject({
			outcome: "done",
			summary: "The sum is 7.",
		});
		expect(
			await notificationOf(
				routineReviewNeededNotification,
				agentNotificationKeys.review(prepared.conversationId),
			),
		).toBeUndefined();
	});

	test("a routine that never replies needs review once its nudges run out", async () => {
		const prepared = await prepareRoutine();
		for (let turn = 0; turn < 3; turn++) {
			model.mockImplementationOnce(async (_ctx, input) => {
				await input.emit(start());
				return { error: undefined, data: { usage, connectionId } };
			});
		}
		expect(await executeRun(context, { runId: prepared.runId })).toMatchObject({
			data: { status: "completed" },
		});
		expect(model.mock.calls[1]?.[1].messages).toContainEqual(
			expect.objectContaining({ role: "user", content: routineContinuation }),
		);
		expect(await selectRun(prepared.runId)).toMatchObject({
			outcome: "needs_review",
		});
		expect(
			await notificationOf(
				routineReviewNeededNotification,
				agentNotificationKeys.review(prepared.conversationId),
			),
		).toMatchObject({ resolved_at: null, recipients: [userId] });
	});

	test("a routine run still finishes when its notification can't be sent", async () => {
		const prepared = await prepareRoutine();
		reply("Starting.");
		reply("Still looking.");
		reply("I have not completed the check.");
		const logged = vi.spyOn(logger, "error").mockImplementation(() => {});
		const refusing: ServiceContext = {
			...context,
			config: {
				...context.config,
				hooks: [
					...context.config.hooks,
					{
						service: "notifications",
						event: "beforeSend",
						handler: async () => {
							throw new LucidError({
								type: "basic",
								status: 500,
								message: copy.literal("Refused"),
							});
						},
					},
				],
			},
		};

		expect(await executeRun(refusing, { runId: prepared.runId })).toMatchObject(
			{ data: { status: "completed" } },
		);
		expect(await selectRun(prepared.runId)).toMatchObject({
			status: "completed",
			outcome: "done",
		});
		expect(
			await notificationOf(
				routineReviewNeededNotification,
				agentNotificationKeys.review(prepared.conversationId),
			),
		).toBeUndefined();
		expect(logged).toHaveBeenCalledWith(
			expect.objectContaining({
				message: "Agent routine notification could not be sent",
			}),
		);
	});

	test("run finished hooks hear once how a run ended, and a failing one never stops it", async () => {
		const prepared = await prepareRoutine();
		reply("Starting.");
		reply("Still looking.");
		reply("I have not completed the check.");
		const finished: unknown[] = [];
		const hooked: ServiceContext = {
			...context,
			config: {
				...context.config,
				hooks: [
					...context.config.hooks,
					{
						service: "agents",
						event: "afterRunFinish",
						handler: async ({ meta, data }) => {
							finished.push({ meta, data });
							return;
						},
					},
				],
			},
		};

		expect(await executeRun(hooked, { runId: prepared.runId })).toMatchObject({
			data: { status: "completed" },
		});
		expect(finished).toEqual([
			{
				meta: {
					actor: { type: "user", userId, agentRunId: prepared.runId },
				},
				data: {
					runId: prepared.runId,
					conversationId: prepared.conversationId,
					agentKey: testAgent.key,
					routineId: expect.any(String),
					status: "completed",
					result: { outcome: "done", summary: expect.any(String) },
					errorMessage: null,
				},
			},
		]);

		const chat = await prepare();
		const logged = vi.spyOn(logger, "error").mockImplementation(() => {});
		const ranAfterFailure: string[] = [];
		const failing: ServiceContext = {
			...context,
			config: {
				...context.config,
				hooks: [
					...context.config.hooks,
					{
						service: "agents",
						event: "afterRunFinish",
						handler: async () => {
							throw new LucidError({
								type: "basic",
								status: 500,
								message: copy.literal("Refused"),
							});
						},
					},
					{
						service: "agents",
						event: "afterRunFinish",
						handler: async ({ data }) => {
							ranAfterFailure.push(data.runId);
							return;
						},
					},
				],
			},
		};

		expect(
			(await cancelRun(failing, { runId: chat.runId, userId })).error,
		).toBeUndefined();
		expect(await selectRun(chat.runId)).toMatchObject({ status: "canceled" });
		//* a hook that fails doesn't stop the ones after it
		expect(ranAfterFailure).toEqual([chat.runId]);
		expect(logged).toHaveBeenCalledWith(
			expect.objectContaining({ message: "Agent run finished hooks failed" }),
		);
	});

	test.each([
		{
			remoteStatus: "failed",
			remoteUsage: undefined,
			expectedRunStatus: "failed",
			expectedUsageStatus: "failed",
		},
		{
			remoteStatus: "processing",
			remoteUsage: usage,
			expectedRunStatus: "interrupted",
			expectedUsageStatus: "success",
		},
		{
			remoteStatus: "processing",
			remoteUsage: undefined,
			expectedRunStatus: "interrupted",
			expectedUsageStatus: "pending",
		},
	])(
		"settles a model failure reported remotely as $remoteStatus with usage $expectedUsageStatus",
		async ({
			remoteStatus,
			remoteUsage,
			expectedRunStatus,
			expectedUsageStatus,
		}) => {
			const prepared = await prepare();
			const queuedId = randomUUID();
			await submitInput(context, {
				conversationId: prepared.conversationId,
				userId,
				inputId: queuedId,
				text: "Wait for this run",
				delivery: { kind: "queue" },
			});
			model.mockImplementationOnce(async (_context, input) => {
				await input.onRequest?.(connectionId);
				return {
					data: undefined,
					error: {
						type: "basic",
						status: 502,
						key: "agent_model_failed",
						message: copy.literal("Provider failed"),
					},
				};
			});
			remoteRequest.mockImplementation(async (path: string) => ({
				error: undefined,
				data: {
					json: {
						data: {
							requestId: path.split("/").at(-1),
							status: remoteStatus,
							...(remoteUsage ? { usage: remoteUsage } : {}),
						},
					},
				},
			}));
			expect(
				await executeRun(context, { runId: prepared.runId }),
			).toMatchObject({
				data: { status: expectedRunStatus },
			});
			expect(await selectRun(queuedId)).toBeUndefined();
			expect(
				(
					await getConversation(context, {
						id: prepared.conversationId,
						userId,
					})
				).data?.queuePaused,
			).toBe(expectedRunStatus === "failed");
			const AiGenerations = new AiGenerationsRepository(context.db);
			const record = await AiGenerations.selectSingleByRequestId({
				requestId: model.mock.calls[0]?.[1].requestId ?? "",
				select: ["status", "credits"],
			});
			expect(record.data?.status).toBe(expectedUsageStatus);
			expect(record.data?.credits).toBe(remoteUsage ? 1 : null);
		},
	);

	test("watching a run sends its saved reply, then finishes", async () => {
		const prepared = await prepare();
		reply("Background reply.");
		await executeRun(context, { runId: prepared.runId });

		const events: AgentStreamEvent[] = [];
		const watched = await watchRun(context, {
			runId: prepared.runId,
			signal: new AbortController().signal,
			emit: async (event) => {
				events.push(event);
			},
		});
		expect(watched.error).toBeUndefined();
		expect(events).toEqual([
			{
				type: "message",
				message: expect.objectContaining({
					role: "user",
					parts: [{ type: "text", text: "Hello" }],
				}),
			},
			{
				type: "message",
				message: expect.objectContaining({
					role: "assistant",
					parts: [{ type: "text", text: "Background reply." }],
				}),
			},
			{
				type: "context",
				runId: prepared.runId,
				context: expect.objectContaining({ status: "ready" }),
			},
			{ type: "inputs", inputs: [], queuePaused: false },
			{ type: "finish", runId: prepared.runId, status: "completed" },
		]);
	});

	test("a disconnected HTTP viewer leaves the same model request running and can replay its remaining events", async () => {
		const prepared = await prepare();
		const started = Promise.withResolvers<void>();
		const resume = Promise.withResolvers<void>();
		model.mockImplementationOnce(async (_context, input) => {
			await input.emit(start());
			await input.emit({ type: "text-delta", text: "First. " });
			started.resolve();
			await resume.promise;
			expect(input.signal?.aborted).toBe(false);
			await input.emit({ type: "text-delta", text: "Second." });
			return { error: undefined, data: { usage, connectionId } };
		});
		vi.spyOn(httpServiceContext, "default").mockReturnValue(context);
		const tasks: Promise<unknown>[] = [];
		const app = new Hono<LucidHonoGeneric>();
		app.post("/run", (c) => {
			c.set("ctx", {
				waitUntil: (task) => {
					tasks.push(task);
				},
			});
			return streamRun(c, context, { runId: prepared.runId });
		});
		const response = await app.request("/run", { method: "POST" });
		expect(response.headers.get("Lucid-Agent-Run-Id")).toBe(prepared.runId);
		expect(response.headers.get("Cache-Control")).toBe(
			"no-cache, no-transform",
		);
		const reader = response.body?.getReader();
		assert(reader);
		await started.promise;
		const stream = findRunStream(context.config, prepared.runId);
		assert(stream);
		const first = stream
			.read(stream.initialCursor)
			?.find((entry) => entry.event.type === "text-delta");
		assert(first);
		await reader.cancel();
		resume.resolve();
		await Promise.all(tasks);
		const events: AgentStreamEvent[] = [];
		const changed = vi.spyOn(
			AgentMessagesRepository.prototype,
			"selectChangedForRun",
		);
		await watchRun(context, {
			runId: prepared.runId,
			cursor: first.id,
			signal: new AbortController().signal,
			emit: async (event) => {
				events.push(event);
			},
		});
		expect(events.filter((event) => event.type === "text-delta")).toMatchObject(
			[{ text: "Second." }],
		);
		expect(events).toContainEqual({
			type: "finish",
			runId: prepared.runId,
			status: "completed",
		});
		expect(changed).not.toHaveBeenCalled();
		expect(model).toHaveBeenCalledTimes(1);
		expect(tasks).toHaveLength(1);
	});

	test("an agent runner executes a streamed run and serves its viewer the runner's events", async () => {
		const prepared = await prepare();
		const hostStart = vi.fn<AgentRunnerInstance["start"]>(async () => ({
			error: undefined,
			data: { cursor: "live:hosted:0" },
		}));
		const hostWatch = vi.fn<AgentRunnerInstance["watch"]>(
			async (_context, input) => {
				await input.emit(
					{ type: "finish", runId: input.runId, status: "completed" },
					"live:hosted:1",
				);
				return { error: undefined, data: undefined };
			},
		);
		const hosted = withRunner({ start: hostStart, watch: hostWatch });
		vi.spyOn(httpServiceContext, "default").mockReturnValue(hosted);
		const tasks: Promise<unknown>[] = [];
		const app = new Hono<LucidHonoGeneric>();
		app.post("/run", (c) => {
			c.set("ctx", {
				waitUntil: (task) => {
					tasks.push(task);
				},
			});
			return streamRun(c, hosted, { runId: prepared.runId });
		});

		const response = await app.request("/run", { method: "POST" });
		expect(response.headers.get("Lucid-Agent-Run-Id")).toBe(prepared.runId);
		expect(await response.text()).toContain("id: live:hosted:1");
		expect(hostStart).toHaveBeenCalledWith(hosted, { runId: prepared.runId });
		expect(hostWatch).toHaveBeenCalledWith(
			hosted,
			expect.objectContaining({
				runId: prepared.runId,
				cursor: "live:hosted:0",
			}),
		);
		expect(model).not.toHaveBeenCalled();
		expect(tasks).toHaveLength(0);
	});

	test.each([
		{ status: 503, terminal: false },
		{ status: 404, terminal: true },
	])(
		"a viewer's watch that fails with $status ends with an error event: $terminal",
		async ({ status, terminal }) => {
			const prepared = await prepare();
			const hosted = withRunner({
				start: async () => ({
					error: undefined,
					data: { cursor: "live:hosted:0" },
				}),
				watch: async () => ({
					data: undefined,
					error: {
						type: "basic",
						status,
						message: copy.literal("Unavailable"),
					},
				}),
			});
			vi.spyOn(httpServiceContext, "default").mockReturnValue(hosted);
			const app = new Hono<LucidHonoGeneric>();
			app.post("/run", (c) => streamRun(c, hosted, { runId: prepared.runId }));

			const response = await app.request("/run", { method: "POST" });

			//* without an error event, the client reconnects to a run that may still recover
			expect((await response.text()).includes('"type":"error"')).toBe(terminal);
		},
	);

	test("recovery returns a run stopped before its question was answered to waiting, so the answer can continue it", async () => {
		const prepared = await prepare();
		callTool({ id: "unanswered", name: confirmationTool.key, input: {} });
		expect(await executeRun(context, { runId: prepared.runId })).toMatchObject({
			data: { status: "waiting" },
		});
		//* an answer's slice claimed the run, then stopped before saving the answer
		await new AgentRunsRepository(context.db).transition({
			runId: prepared.runId,
			from: ["waiting"],
			status: "interrupted",
			now: new Date().toISOString(),
		});

		await recoverRuns(context);

		expect((await selectRun(prepared.runId))?.status).toBe("waiting");
		expect(
			vi
				.mocked(enqueueRun)
				.mock.calls.some(([, input]) => input.runId === prepared.runId),
		).toBe(false);

		reply("Done");
		expect(
			await executeRun(context, {
				runId: prepared.runId,
				answer: {
					interactionId: await interactionId(prepared.conversationId),
					action: "submit",
					response: {},
					userId,
				},
			}),
		).toMatchObject({ data: { status: "completed" } });
	});

	test.each([
		{ response: { value: "one" }, handed: true },
		{ response: { value: 1 }, handed: false },
	])(
		"an agent runner is only handed an answer the run accepts, so a rejected one can't replace another (handed: $handed)",
		async ({ response, handed }) => {
			const prepared = await prepare();
			callTool({ id: "step-write", name: stepWriteTool.key, input: {} });
			await executeRun(context, { runId: prepared.runId });
			const hostStart = vi.fn<AgentRunnerInstance["start"]>(async () => ({
				error: undefined,
				data: { cursor: "live:hosted:0" },
			}));
			const hosted = withRunner({
				start: hostStart,
				watch: async () => ({ error: undefined, data: undefined }),
			});
			vi.spyOn(httpServiceContext, "default").mockReturnValue(hosted);
			const answer = {
				interactionId: await interactionId(prepared.conversationId),
				action: "submit" as const,
				response,
				userId,
			};
			const app = new Hono<LucidHonoGeneric>();
			app.post("/run", (c) =>
				streamRun(c, hosted, { runId: prepared.runId, answer }),
			);

			const sent = await app.request("/run", { method: "POST" });

			expect(sent.ok).toBe(handed);
			expect(hostStart).toHaveBeenCalledTimes(handed ? 1 : 0);
		},
	);

	test("the run job hands its run to the agent runner, answering as a submission", async () => {
		const prepared = await prepare();
		const runId = prepared.runId;
		callTool({ id: "step-write", name: stepWriteTool.key, input: {} });
		await executeRun(context, { runId });
		model.mockClear();
		const hostStart = vi.fn<AgentRunnerInstance["start"]>(async () => ({
			error: undefined,
			data: { cursor: "live:hosted:0" },
		}));
		const hosted = withRunner({
			start: hostStart,
			watch: async () => ({ error: undefined, data: undefined }),
		});
		const answer = {
			interactionId: await interactionId(prepared.conversationId),
			response: { value: "one" },
			userId,
		};

		const result = await getJobDefinitionRuntime(executeAgentRunJob).execute(
			hosted,
			{ runId, answer },
			{
				jobId: randomUUID(),
				attempt: 1,
				maxAttempts: 1,
				trigger: { type: "enqueue" },
				signal: new AbortController().signal,
			},
		);
		expect(result).toMatchObject({ type: "success" });
		expect(hostStart).toHaveBeenCalledWith(hosted, {
			runId,
			answer: { ...answer, action: "submit" },
		});
		expect(model).not.toHaveBeenCalled();
	});

	test("a hosted slice publishes to the stream its host opened, so its starter follows it from the first event", async () => {
		const prepared = await prepare();
		reply("Hosted reply.");
		const opened = startRunStream(context.config, prepared.runId);

		await executeHostedRun(context, { runId: prepared.runId });
		expect((await selectRun(prepared.runId))?.status).toBe("completed");
		expect(findRunStream(context.config, prepared.runId)).toBe(opened);
		expect(
			opened.read(opened.initialCursor)?.map((entry) => entry.event),
		).toEqual(
			expect.arrayContaining([
				expect.objectContaining({
					type: "text-delta",
					text: "Hosted reply.",
				}),
				expect.objectContaining({ type: "finish", status: "completed" }),
			]),
		);
	});

	test.each([
		{
			stop: "a server failure",
			retried: true,
			arrange: async () => {
				vi.spyOn(
					AgentRunsRepository.prototype,
					"selectForExecution",
				).mockResolvedValueOnce({
					data: undefined,
					error: {
						type: "basic",
						status: 500,
						message: copy.literal("Database unavailable"),
					},
				});
			},
		},
		{
			stop: "another worker's lease",
			retried: true,
			arrange: async (runId: string) => {
				const Runs = new AgentRunsRepository(context.db);
				const run = await Runs.selectSingle({
					select: ["execution_version"],
					where: [{ key: "id", operator: "=", value: runId }],
				});
				await Runs.claimExecution({
					runId,
					token: randomUUID(),
					expectedVersion: run.data?.execution_version ?? 0,
					now: new Date().toISOString(),
					leaseExpiresAt: new Date(Date.now() + 60_000).toISOString(),
				});
			},
		},
		{
			stop: "a missing answer",
			retried: false,
			arrange: async (runId: string) => {
				callTool({ id: "unanswered", name: confirmationTool.key, input: {} });
				await executeRun(context, { runId });
			},
		},
	])(
		"a hosted slice stopped by $stop rejects for its host to retry: $retried",
		async ({ retried, arrange }) => {
			const prepared = await prepare();
			await arrange(prepared.runId);
			const opened = startRunStream(context.config, prepared.runId);

			const hosted = executeHostedRun(context, { runId: prepared.runId });

			if (retried) {
				await expect(hosted).rejects.toThrow();
			} else {
				await hosted;
			}
			//* a retried slice leaves its viewers following the run, rather than ending their stream with an error
			expect(
				opened
					.read(opened.initialCursor)
					?.some((entry) => entry.event.type === "error"),
			).toBe(!retried);
			expect(opened.active).toBe(false);
		},
	);

	test("a saved cursor resumes updates to earlier messages even when timestamps match", async () => {
		const prepared = await prepare();
		const Messages = new AgentMessagesRepository(context.db);
		const Runs = new AgentRunsRepository(context.db);
		const selected = await Runs.selectSingle({
			select: ["id", "execution_version"],
			where: [{ key: "id", operator: "=", value: prepared.runId }],
		});
		const run = selected.data;
		assert(run);
		const token = randomUUID();
		expect(
			(
				await Runs.claimExecution({
					runId: run.id,
					token,
					expectedVersion: run.execution_version,
					now: new Date().toISOString(),
					leaseExpiresAt: new Date(Date.now() + 60_000).toISOString(),
				})
			).data,
		).toBe(true);
		const now = new Date().toISOString();
		const firstId = randomUUID();
		const write = (id: string, revision: number, text: string) =>
			Messages.upsertForRun({
				id,
				conversationId: prepared.conversationId,
				runId: prepared.runId,
				token,
				executionVersion: run.execution_version + 1,
				revision,
				parts: [{ type: "text", text }],
				now,
			});
		expect((await write(firstId, 1, "old")).data).toBe(true);
		expect((await write(randomUUID(), 2, "later")).data).toBe(true);
		const cursor = { executionVersion: run.execution_version + 1, revision: 2 };
		expect((await write(firstId, 3, "new")).data).toBe(true);
		const updated = await Messages.selectChangedForRun({
			runId: prepared.runId,
			cursor,
		});
		expect(updated.data).toMatchObject([
			{ id: firstId, parts: [{ text: "new" }], revision: 3 },
		]);
		await cancelRun(context, { runId: prepared.runId, userId });
		const ids: (string | undefined)[] = [];
		const events: AgentStreamEvent[] = [];
		await watchRun(context, {
			runId: prepared.runId,
			cursor: savedStreamCursor(prepared.runId, cursor),
			signal: new AbortController().signal,
			emit: async (event, id) => {
				events.push(event);
				ids.push(id);
			},
		});
		expect(events.filter((event) => event.type === "message")).toMatchObject([
			{ message: { id: firstId } },
		]);
		expect(ids[0]).toBe(
			savedStreamCursor(prepared.runId, { ...cursor, revision: 3 }),
		);
	});

	test("an expired live cursor recovers replacing snapshots without repeating the model", async () => {
		const prepared = await prepare();
		reply("A recovered reply.");
		await executeRun(context, { runId: prepared.runId });
		const events: AgentStreamEvent[] = [];
		await watchRun(context, {
			runId: prepared.runId,
			cursor: `live:${randomUUID()}:999`,
			signal: new AbortController().signal,
			emit: async (event) => {
				events.push(event);
			},
		});
		expect(events.filter((event) => event.type === "message")).toHaveLength(2);
		expect(events).toContainEqual({
			type: "finish",
			runId: prepared.runId,
			status: "completed",
		});
		expect(model).toHaveBeenCalledTimes(1);
	});

	test("a slow viewer receives queue events published while the execution buffer closes", async () => {
		const prepared = await prepare();
		const stream = startRunStream(context.config, prepared.runId);
		stream.publish({
			type: "finish",
			runId: prepared.runId,
			status: "completed",
		});
		const events: AgentStreamEvent[] = [];
		await watchRun(context, {
			runId: prepared.runId,
			cursor: stream.initialCursor,
			signal: new AbortController().signal,
			emit: async (event) => {
				events.push(event);
				if (event.type === "finish") {
					stream.publish({ type: "next", runId: "next-run" });
					stream.close();
				}
			},
		});
		expect(events).toEqual([
			{ type: "finish", runId: prepared.runId, status: "completed" },
			{ type: "next", runId: "next-run" },
		]);
	});

	test("an unchanged saved version avoids decoding reply payloads on subsequent watch polls", async () => {
		const prepared = await prepare();
		const controller = new AbortController();
		const changed = vi.spyOn(
			AgentMessagesRepository.prototype,
			"selectChangedForRun",
		);
		const read = AgentMessagesRepository.prototype.selectRunVersion;
		let polls = 0;
		vi.spyOn(
			AgentMessagesRepository.prototype,
			"selectRunVersion",
		).mockImplementation(async function (runId) {
			const result = await read.call(this, runId);
			if (++polls === 3) controller.abort();
			return result;
		});
		await watchRun(context, {
			runId: prepared.runId,
			signal: controller.signal,
			emit: async () => {},
		});
		expect(polls).toBe(3);
		expect(changed).toHaveBeenCalledTimes(1);
	});

	test("saved user messages register provenance once and retries cannot authorize changed URLs", async () => {
		const prepared = await prepare({
			text: "Read https://example.com/original",
		});
		expect(
			(
				await isUrlInConversation(context, {
					conversationId: prepared.conversationId,
					url: "https://example.com/original",
				})
			).data,
		).toBe(true);
		const retried = await startRun(context, {
			userId,
			conversationId: prepared.conversationId,
			text: "Read https://example.com/invented",
			runId: prepared.requestId,
		});
		expect(retried.error).toBeUndefined();
		expect(
			(
				await isUrlInConversation(context, {
					conversationId: prepared.conversationId,
					url: "https://example.com/invented",
				})
			).data,
		).toBe(false);
	});
});

describe("conversation compaction", () => {
	//* longer than the tail kept verbatim at this limit, so there is always something to summarize
	const longReply = `Draft saved. No publishing was requested. ${"Detail. ".repeat(300)}`;
	const summaryOf = (checkpoint?: Checkpoint | null) =>
		(JSON.stringify(checkpoint?.messages[0]) ?? "").includes(
			"Earlier chat summary",
		);
	const compactAfterReply = async () => {
		const prepared = await prepare();
		reply(longReply);
		await executeRun(context, { runId: prepared.runId });
		const requestId = randomUUID();
		const compact = await startRun(context, {
			conversationId: prepared.conversationId,
			userId,
			runId: requestId,
			purpose: "compact",
		});
		expect(compact.error).toBeUndefined();
		return { ...prepared, compactId: requestId };
	};
	beforeEach(() => {
		// Leave room for the runner tool definitions as well as conversation history.
		inputTokenLimit = 6_300;
	});

	test("a summary outlives the run that wrote it", async () => {
		inputTokenLimit = 6_000;
		const prepared = await compactAfterReply();
		reply("Current goal: draft content.");
		await executeRun(context, { runId: prepared.compactId });
		await context.db.kysely
			.deleteFrom("lucid_agent_runs")
			.where("id", "=", prepared.compactId)
			.execute();

		const records = await context.db.kysely
			.selectFrom("lucid_agent_compactions")
			.select(["run_id", "summary"])
			.where("conversation_id", "=", prepared.conversationId)
			.execute();
		expect(records).toEqual([
			{ run_id: null, summary: "Current goal: draft content." },
		]);
	});

	test("manual compaction keeps history and continues from only the newest summary", async () => {
		//* reserve context budget for metadata, the newest summary and a follow-up
		inputTokenLimit = 6_900;
		const prepared = await compactAfterReply();
		reply(
			"Current goal: draft content. Constraint: never publish without approval.",
		);
		const events: AgentStreamEvent[] = [];
		expect(
			await executeRun(context, {
				runId: prepared.compactId,
				emit: async (event) => {
					events.push(event);
				},
			}),
		).toMatchObject({ data: { status: "completed" } });
		const [chat, compaction] = model.mock.calls.map(([, input]) => input);
		//* the summary request repeats the chat's prefix, so the prompt cache applies
		expect(compaction).toMatchObject({
			purpose: "compact",
			instructions: chat?.instructions,
			tools: chat?.tools,
		});
		expect(compaction?.messages.slice(0, chat?.messages.length)).toEqual(
			chat?.messages,
		);
		expect(
			events.some(
				(event) =>
					event.type === "context" && event.context.status === "compacting",
			),
		).toBe(true);
		const records = await context.db.kysely
			.selectFrom("lucid_agent_compactions")
			.selectAll()
			.where("conversation_id", "=", prepared.conversationId)
			.execute();
		expect(records).toHaveLength(1);
		expect(await partsOf(prepared.conversationId)).toHaveLength(2);

		const next = randomUUID();
		await startRun(context, {
			conversationId: prepared.conversationId,
			userId,
			runId: next,
			text: "Continue in French",
		});
		reply(`Continuing with the French draft. ${"Détail. ".repeat(300)}`);
		await executeRun(context, { runId: next });
		const continued = model.mock.calls[2]?.[1];
		expect(continued?.messages[0]).toMatchObject({
			content: expect.stringContaining("never publish without approval"),
		});
		expect(continued?.messages).not.toContainEqual({
			role: "user",
			content: sentAs("Hello"),
		});
		expect(continued?.messages.at(-1)).toEqual({
			role: "user",
			content: sentAs("Continue in French"),
		});
		//* history is only offered once context has been summarized
		const toolKeys = (index: number) =>
			model.mock.calls[index]?.[1].tools.map((tool) => tool.name);
		expect(toolKeys(0)).not.toContain("lucid_history_read");
		expect(toolKeys(2)).toContain("lucid_history_read");
		const charged = await context.db.kysely
			.selectFrom("lucid_ai_generations")
			.select(["feature_key"])
			.where("agent_run_id", "=", prepared.compactId)
			.execute();
		expect(charged).toEqual([{ feature_key: "agent.compact" }]);

		const second = randomUUID();
		await startRun(context, {
			conversationId: prepared.conversationId,
			userId,
			runId: second,
			purpose: "compact",
		});
		reply("Updated goal: continue drafting in French, without publishing.");
		await executeRun(context, { runId: second });
		expect(model.mock.calls[3]?.[1].messages[0]).toMatchObject({
			content: expect.stringContaining("never publish without approval"),
		});
		const afterSecond = randomUUID();
		await startRun(context, {
			conversationId: prepared.conversationId,
			userId,
			runId: afterSecond,
			text: "Carry on",
		});
		reply("Ready.");
		await executeRun(context, { runId: afterSecond });
		const latestContext = model.mock.calls[4]?.[1].messages;
		expect(latestContext?.[0]).toMatchObject({
			content: expect.stringContaining("Updated goal:"),
		});
		expect(JSON.stringify(latestContext)).not.toContain(
			"Current goal: draft content",
		);
		const conversation = await getConversation(context, {
			id: prepared.conversationId,
			userId,
		});
		expect(conversation.data?.compactions).toHaveLength(2);
		expect(conversation.data?.context).toMatchObject({
			model: "test-model",
			tokenLimit: 6_900,
			status: "ready",
		});
	});

	test("recovers when saving the checkpoint fails after the summary", async () => {
		const prepared = await compactAfterReply();
		const update = AgentRunsRepository.prototype.updateWithToken;
		let interrupted = false;
		vi.spyOn(
			AgentRunsRepository.prototype,
			"updateWithToken",
		).mockImplementation(function (this: AgentRunsRepository, props) {
			if (
				!interrupted &&
				props.runId === prepared.compactId &&
				!props.checkpoint.compaction &&
				summaryOf(props.checkpoint)
			) {
				interrupted = true;
				throw new Error("Checkpoint write interrupted");
			}
			return update.call(this, props);
		});
		reply("Goal: continue drafting.");
		expect(
			await executeRun(context, { runId: prepared.compactId }),
		).toMatchObject({
			data: { status: "interrupted" },
		});
		const saved = await selectRun(prepared.compactId);
		expect(saved?.checkpoint?.compaction).toBeDefined();
		expect(saved?.checkpoint?.messages[0]).toMatchObject({
			content: sentAs("Hello"),
		});
		reply("Goal: continue drafting.");
		expect(
			await executeRun(context, { runId: prepared.compactId }),
		).toMatchObject({
			data: { status: "completed" },
		});
		expect(model.mock.calls[2]?.[1].requestId).toBe(
			model.mock.calls[1]?.[1].requestId,
		);
		const records = await context.db.kysely
			.selectFrom("lucid_agent_compactions")
			.select("id")
			.where("run_id", "=", prepared.compactId)
			.execute();
		expect(records).toHaveLength(1);
	});

	test("history retrieval is scoped to the conversation and returns bounded pages", async () => {
		inputTokenLimit = 16_000;
		const other = await prepare();
		const prepared = await prepare();
		const messages = new AgentMessagesRepository(context.db);
		const messageId = randomUUID();
		await messages.appendOnce({
			id: messageId,
			conversationId: prepared.conversationId,
			runId: prepared.runId,
			parts: [{ type: "text", text: "saved ".repeat(2000) }],
			createdAt: new Date().toISOString(),
		});
		callTool({
			id: "foreign",
			name: "lucid_history_read",
			input: { messageId: other.requestId },
		});
		callTool({ id: "first", name: "lucid_history_read", input: { messageId } });
		callTool({
			id: "rest",
			name: "lucid_history_read",
			input: { messageId, offset: 8000 },
		});
		reply("Read the saved details.");
		expect(await executeRun(context, { runId: prepared.runId })).toMatchObject({
			data: { status: "completed" },
		});
		const parts = await partsOf(prepared.conversationId);
		expect(parts).toContainEqual(
			expect.objectContaining({
				type: "tool",
				id: "foreign",
				status: "failed",
			}),
		);
		expect(parts).toContainEqual(
			expect.objectContaining({
				type: "tool",
				id: "first",
				output: expect.objectContaining({ nextOffset: 8000 }),
			}),
		);
		expect(parts).toContainEqual(
			expect.objectContaining({
				type: "tool",
				id: "rest",
				output: expect.objectContaining({ nextOffset: null }),
			}),
		);
	});

	test("an interrupted compaction reuses its request and preserves the original context", async () => {
		const prepared = await compactAfterReply();
		model.mockImplementationOnce(async () => ({
			error: {
				type: "basic",
				status: 502,
				message: copy("server:agent.connection.failed"),
			},
			data: undefined,
		}));
		remoteRequest.mockResolvedValue({
			error: undefined,
			data: {
				json: { data: { requestId: randomUUID(), status: "processing" } },
			},
		});
		await executeRun(context, { runId: prepared.compactId });
		const interrupted = await selectRun(prepared.compactId);
		expect(interrupted?.status).toBe("interrupted");
		expect(interrupted?.checkpoint?.messages[0]).toMatchObject({
			content: sentAs("Hello"),
		});
		const remoteId = model.mock.calls[1]?.[1].requestId;
		reply("Goal: continue drafting.");
		await executeRun(context, { runId: prepared.compactId });
		expect(model.mock.calls[2]?.[1].requestId).toBe(remoteId);
		expect(
			await context.db.kysely
				.selectFrom("lucid_agent_compactions")
				.select("id")
				.where("run_id", "=", prepared.compactId)
				.execute(),
		).toHaveLength(1);
	});

	test("rejects an incomplete summary and preserves its billed usage and original context", async () => {
		const prepared = await compactAfterReply();
		model.mockImplementationOnce(async (_context, input) => {
			await input.onRequest?.(connectionId);
			await input.emit({ type: "text-delta", text: "Incomplete handoff" });
			remoteRequest.mockResolvedValue({
				error: undefined,
				data: {
					json: {
						data: { requestId: input.requestId, status: "failed", usage },
					},
				},
			});
			return {
				data: undefined,
				error: {
					type: "basic",
					status: 502,
					key: "agent_compaction_failed",
					message: copy("server:agent.compaction.failed"),
				},
			};
		});
		expect(
			await executeRun(context, { runId: prepared.compactId }),
		).toMatchObject({
			data: { status: "failed" },
		});
		expect(
			(await selectRun(prepared.compactId))?.checkpoint?.messages[0],
		).toMatchObject({ content: sentAs("Hello") });
		const records = await context.db.kysely
			.selectFrom("lucid_agent_compactions")
			.select("id")
			.where("run_id", "=", prepared.compactId)
			.execute();
		expect(records).toHaveLength(0);
		const charged = await context.db.kysely
			.selectFrom("lucid_ai_generations")
			.select(["feature_key", "credits"])
			.where("agent_run_id", "=", prepared.compactId)
			.execute();
		expect(charged).toEqual([{ feature_key: "agent.compact", credits: 1 }]);
	});

	test("carries on without compacting when an automatic compaction fails but the request still fits", async () => {
		const prepared = await prepare();
		reply(longReply);
		await executeRun(context, { runId: prepared.runId });
		const next = randomUUID();
		await startRun(context, {
			conversationId: prepared.conversationId,
			userId,
			runId: next,
			text: "Check the history",
		});
		//* the provider counts this request close to the limit, so compaction is due before the next turn
		model.mockImplementationOnce(async (_ctx, input) => {
			await input.emit(start());
			await input.emit({
				type: "tool-call",
				id: "missing",
				name: "lucid_history_read",
				input: { messageId: randomUUID() },
			});
			return {
				error: undefined,
				data: {
					usage: {
						...usage,
						tokens: {
							...usage.tokens,
							input: { ...usage.tokens.input, total: inputTokenLimit - 300 },
						},
					},
					connectionId,
				},
			};
		});
		model.mockImplementationOnce(async () => ({
			error: {
				type: "basic",
				status: 502,
				message: copy("server:agent.connection.failed"),
			},
			data: undefined,
		}));
		remoteRequest.mockResolvedValue({
			error: undefined,
			data: {
				json: { data: { requestId: randomUUID(), status: "failed" } },
			},
		});
		reply("Done.");

		expect(await executeRun(context, { runId: next })).toMatchObject({
			data: { status: "completed" },
		});
		expect(model.mock.calls.slice(1).map(([, input]) => input.purpose)).toEqual(
			[undefined, "compact", undefined],
		);
		expect((await selectRun(next))?.checkpoint?.compactionFailed).toBe(true);
	});

	test("compacts and retries with a new request when the model cannot read the whole request", async () => {
		const prepared = await prepare();
		reply(longReply);
		await executeRun(context, { runId: prepared.runId });
		const next = randomUUID();
		await startRun(context, {
			conversationId: prepared.conversationId,
			userId,
			runId: next,
			text: "Next",
		});
		model.mockImplementationOnce(async (_ctx, input) => {
			await input.emit(start());
			return {
				data: undefined,
				error: {
					type: "basic",
					status: 502,
					key: "agent_context_exceeded",
					message: copy("server:agent.model.failed"),
				},
			};
		});
		remoteRequest.mockResolvedValue({
			error: undefined,
			data: {
				json: { data: { requestId: randomUUID(), status: "failed" } },
			},
		});
		reply("Goal: answer the next request.");
		reply("Done.");

		expect(await executeRun(context, { runId: next })).toMatchObject({
			data: { status: "completed" },
		});
		const [rejected, compaction, retried] = model.mock.calls
			.slice(1)
			.map(([, input]) => input);
		expect(compaction?.purpose).toBe("compact");
		expect(retried?.requestId).not.toBe(rejected?.requestId);
		expect(
			summaryOf(await selectRun(next).then((run) => run?.checkpoint)),
		).toBe(true);
		expect(retried?.messages.at(-1)).toEqual({
			role: "user",
			content: sentAs("Next"),
		});
	});

	test("loads old conversations in batches and compacts before answering", async () => {
		const prepared = await prepare();
		reply("Initial reply.");
		await executeRun(context, { runId: prepared.runId });
		const messages = new AgentMessagesRepository(context.db);
		for (let i = 0; i < 65; i++) {
			await messages.appendOnce({
				id: randomUUID(),
				conversationId: prepared.conversationId,
				runId: prepared.runId,
				parts: [
					{
						type: "text",
						text: `Saved requirement ${i}. ${"detail ".repeat(120)}`,
					},
				],
				createdAt: new Date().toISOString(),
			});
		}
		model.mockImplementation(async (_context, input) => {
			await input.emit(start());
			await input.emit({
				type: "text-delta",
				text:
					input.purpose === "compact"
						? "Keep all saved requirements; retrieve history for their exact values."
						: "Ready to continue.",
			});
			return { error: undefined, data: { usage, connectionId } };
		});
		const next = randomUUID();
		await startRun(context, {
			conversationId: prepared.conversationId,
			userId,
			runId: next,
			text: "Continue now",
		});
		expect(await executeRun(context, { runId: next })).toMatchObject({
			data: { status: "completed" },
		});
		expect(
			model.mock.calls.filter(([, input]) => input.purpose === "compact")
				.length,
		).toBeGreaterThan(1);
		expect(model.mock.calls.at(-1)?.[1].messages.at(-1)).toEqual({
			role: "user",
			content: sentAs("Continue now"),
		});
		const supplied = JSON.stringify(
			model.mock.calls.map(([, input]) => input.messages),
		);
		for (let i = 0; i < 65; i++) {
			expect(supplied).toContain(`Saved requirement ${i}.`);
		}
	});
});

describe("queued and steering inputs", () => {
	const submit = (
		conversationId: string,
		text: string,
		targetRunId?: string,
		inputId = randomUUID(),
	) =>
		submitInput(context, {
			conversationId,
			userId,
			inputId,
			text,
			delivery: targetRunId
				? { kind: "steer", targetRunId }
				: { kind: "queue" },
		});
	const pending = async (conversationId: string) =>
		(await getInputs(context, { conversationId })).data ?? [];

	test.each(["queue", "steer"] as const)(
		"keeps %s references pending until delivery and replays them to the model",
		async (delivery) => {
			const prepared = await prepare();
			const Media = new MediaRepository(context.db);
			const media = await Media.createSingle({
				data: {
					key: randomUUID(),
					uid: randomUUID(),
					storage_adapter_key: "test",
					origin: "human",
					type: "image",
					mime_type: "image/png",
					file_extension: "png",
					file_size: 1,
				},
				returning: ["id"],
				validation: { enabled: true },
			});
			expect(media.error).toBeUndefined();
			if (!media.data) throw new Error("Expected the media fixture");
			const references: AgentReferenceInput[] = [
				{ type: "media", mediaId: media.data.id },
			];
			const denied = await submitInput(context, {
				conversationId: prepared.conversationId,
				userId,
				inputId: randomUUID(),
				text: "",
				references,
				delivery: { kind: "queue" },
			});
			expect(denied.error?.status).toBe(403);
			const requestId = randomUUID();
			const AgentInputs = new AgentInputsRepository(context.db);
			const submitted = await AgentInputs.submit({
				id: requestId,
				conversationId: prepared.conversationId,
				userId,
				text: "",
				references,
				targetRunId: delivery === "steer" ? prepared.runId : null,
			});
			expect(submitted.error).toBeUndefined();
			expect(await pending(prepared.conversationId)).toEqual([
				expect.objectContaining({ id: requestId, text: "", references }),
			]);
			const linked = () =>
				context.db.kysely
					.selectFrom("lucid_agent_media_references")
					.selectAll()
					.where("conversation_id", "=", prepared.conversationId)
					.execute();
			expect(await linked()).toEqual([]);
			reply("First done");
			await executeRun(context, { runId: prepared.runId });
			expect(await linked()).toEqual([
				expect.objectContaining({ media_id: media.data.id }),
			]);
			expect(await partsOf(prepared.conversationId)).toContainEqual({
				type: "reference",
				reference: expect.objectContaining({
					...references[0],
					label: expect.any(String),
					mimeType: "image/png",
				}),
			});
			if (delivery === "queue") {
				reply("Image linked");
				await executeRun(context, { runId: requestId });
			}
			const checkpoint = (
				await selectRun(delivery === "queue" ? requestId : prepared.runId)
			)?.checkpoint;
			expect(checkpoint?.messages).toContainEqual(
				expect.objectContaining({
					role: "user",
					sourceId: requestId,
					content: expect.stringContaining(
						`<attachment type="media" media_id="${media.data.id}"`,
					),
				}),
			);
		},
	);

	test("retries preserve attachments and cancellation never registers queued resources", async () => {
		const client = (await testConfig.getDatabase()).client;
		const editor = await client
			.insertInto("lucid_users")
			.values({
				email: `${randomUUID()}@example.test`,
				username: randomUUID(),
				secret: "test",
				super_admin: 1,
			})
			.returning("id")
			.executeTakeFirstOrThrow();
		const chat = await insertConversation(context, {
			agentKey: testAgent.key,
			userId: editor.id,
		});
		if (!chat.data) throw new Error("Expected the chat fixture");
		await startRun(context, {
			conversationId: chat.data.id,
			userId: editor.id,
			runId: randomUUID(),
			text: "Start",
		});
		const Media = new MediaRepository(context.db);
		const media = await Media.createSingle({
			data: {
				key: randomUUID(),
				uid: randomUUID(),
				storage_adapter_key: "test",
				origin: "human",
				type: "image",
				mime_type: "image/png",
				file_extension: "png",
				file_size: 1,
			},
			returning: ["id"],
			validation: { enabled: true },
		});
		if (!media.data) throw new Error("Expected the media fixture");
		const input = {
			conversationId: chat.data.id,
			userId: editor.id,
			inputId: randomUUID(),
			text: "Review",
			references: [{ type: "media" as const, mediaId: media.data.id }],
			delivery: { kind: "queue" as const },
		};
		const disabledContext = {
			...context,
			config: {
				...context.config,
				ai: {
					...context.config.ai,
					agents: [
						{
							...testAgent,
							features: {
								...testAgent.features,
								media: {
									...testAgent.features.media,
									upload: false,
									attach: false,
								},
							},
						},
					],
				},
			},
		};
		expect((await submitInput(disabledContext, input)).error?.status).toBe(403);
		expect(await pending(chat.data.id)).toEqual([]);
		expect((await submitInput(context, input)).error).toBeUndefined();
		expect(
			(
				await submitInput(context, {
					...input,
					references: [{ mediaId: media.data.id, type: "media" }],
				})
			).error,
		).toBeUndefined();
		expect(
			(await submitInput(context, { ...input, references: [] })).error?.status,
		).toBe(409);
		expect(await pending(chat.data.id)).toHaveLength(1);
		expect(
			(
				await updateInput(context, {
					conversationId: chat.data.id,
					userId: editor.id,
					action: { kind: "cancel", id: input.inputId },
				})
			).error,
		).toBeUndefined();
		expect(await pending(chat.data.id)).toEqual([]);
		expect(
			await client
				.selectFrom("lucid_agent_media_references")
				.selectAll()
				.where("conversation_id", "=", chat.data.id)
				.execute(),
		).toEqual([]);
	});

	test("starts follow-ups in order and accepts retries only with the original text", async () => {
		const prepared = await prepare();
		const second = randomUUID();
		const third = randomUUID();
		expect(
			(await submit(prepared.conversationId, "Second", undefined, second))
				.error,
		).toBeUndefined();
		await submit(prepared.conversationId, "Third", undefined, third);
		await submit(prepared.conversationId, "Second", undefined, second);
		expect(
			(await submit(prepared.conversationId, "Different", undefined, second))
				.error?.status,
		).toBe(409);
		expect(
			(await pending(prepared.conversationId)).map((input) => input.id),
		).toEqual([second, third]);
		expect(await selectRun(second)).toBeUndefined();
		reply("First done");
		await executeRun(context, { runId: prepared.runId });
		expect((await selectRun(second))?.status).toBe("queued");
		expect(await selectRun(third)).toBeUndefined();
		reply("Second done");
		await executeRun(context, { runId: second });
		expect((await selectRun(third))?.status).toBe("queued");
		expect(await pending(prepared.conversationId)).toEqual([]);
	});

	test("taking a message back to edit keeps later messages in order, but a claimed one cannot be taken back", async () => {
		const prepared = await prepare();
		const edited = randomUUID();
		const later = randomUUID();
		await submit(prepared.conversationId, "Original", undefined, edited);
		await submit(prepared.conversationId, "Later", undefined, later);
		const cancel = (id: string) =>
			updateInput(context, {
				conversationId: prepared.conversationId,
				userId,
				action: { kind: "cancel", id },
			});
		expect((await cancel(edited)).error).toBeUndefined();
		reply("Done");
		await executeRun(context, { runId: prepared.runId });
		expect(await selectRun(edited)).toBeUndefined();
		expect((await selectRun(later))?.status).toBe("queued");
		expect((await cancel(later)).error?.status).toBe(409);
	});

	test("stopping pauses the queue until explicitly resumed", async () => {
		const prepared = await prepare();
		const id = randomUUID();
		await submit(prepared.conversationId, "Follow up", undefined, id);
		await cancelRun(context, { runId: prepared.runId, userId });
		await advanceInputs(context, { conversationId: prepared.conversationId });
		expect(await selectRun(id)).toBeUndefined();
		expect(
			(await getConversation(context, { id: prepared.conversationId, userId }))
				.data?.queuePaused,
		).toBe(true);
		expect(
			(
				await updateInput(context, {
					conversationId: prepared.conversationId,
					userId,
					action: { kind: "resume" },
				})
			).error,
		).toBeUndefined();
		expect((await selectRun(id))?.status).toBe("queued");
	});

	test("sending to a paused chat resumes the queue in order, and clearing empties it", async () => {
		const prepared = await prepare();
		const queued = randomUUID();
		await submit(
			prepared.conversationId,
			"Queued before stop",
			undefined,
			queued,
		);
		await cancelRun(context, { runId: prepared.runId, userId });
		const sent = randomUUID();
		await submit(prepared.conversationId, "Sent after stop", undefined, sent);
		expect((await selectRun(queued))?.status).toBe("queued");
		expect(await pending(prepared.conversationId)).toMatchObject([
			{ id: sent },
		]);

		await cancelRun(context, { runId: queued, userId });
		expect(
			(
				await updateInput(context, {
					conversationId: prepared.conversationId,
					userId,
					action: { kind: "clear" },
				})
			).error,
		).toBeUndefined();
		expect(await pending(prepared.conversationId)).toEqual([]);
		expect(
			(await getConversation(context, { id: prepared.conversationId, userId }))
				.data?.queuePaused,
		).toBe(false);
	});

	test("a watching chat hears about the queue and the run that starts next", async () => {
		const prepared = await prepare();
		const next = randomUUID();
		await submit(prepared.conversationId, "Next", undefined, next);
		const events: AgentStreamEvent[] = [];
		reply("Done");
		await executeRun(context, {
			runId: prepared.runId,
			emit: async (event) => {
				events.push(event);
			},
		});
		expect(events.slice(-2)).toEqual([
			{ type: "next", runId: next },
			{ type: "inputs", inputs: [], queuePaused: false },
		]);
	});

	test("canceling an input removes it without adding it to the transcript", async () => {
		const prepared = await prepare();
		const id = randomUUID();
		await submit(prepared.conversationId, "Never send", undefined, id);
		expect(
			(
				await updateInput(context, {
					conversationId: prepared.conversationId,
					userId,
					action: { kind: "cancel", id },
				})
			).error,
		).toBeUndefined();
		await submit(prepared.conversationId, "Never send", undefined, id);
		expect(await pending(prepared.conversationId)).toEqual([]);
		reply("Done");
		await executeRun(context, { runId: prepared.runId });
		expect(await selectRun(id)).toBeUndefined();
		expect(await partsOf(prepared.conversationId)).not.toContainEqual({
			type: "text",
			text: "Never send",
		});
	});

	test("steering a model turn skips its proposed tools and uses a fresh model request", async () => {
		const prepared = await prepare();
		const id = randomUUID();
		model.mockImplementationOnce(async (_context, input) => {
			await input.emit(start());
			await input.emit({
				type: "tool-call",
				id: "write",
				name: "test_write",
				input: {},
			});
			expect(
				(
					await submit(
						prepared.conversationId,
						"Just explain it",
						prepared.runId,
						id,
					)
				).error,
			).toBeUndefined();
			return { error: undefined, data: { usage, connectionId } };
		});
		reply("Explanation");
		expect(await executeRun(context, { runId: prepared.runId })).toMatchObject({
			data: { status: "completed" },
		});
		expect(writeHandler).not.toHaveBeenCalled();
		expect(model).toHaveBeenCalledTimes(2);
		expect(model.mock.calls[0]?.[1].requestId).not.toBe(
			model.mock.calls[1]?.[1].requestId,
		);
		expect(model.mock.calls[1]?.[1].messages).toEqual(
			expect.arrayContaining([
				expect.objectContaining({
					role: "tool",
					toolCallId: "write",
					output: expect.objectContaining({ skipped: true }),
				}),
				expect.objectContaining({
					role: "user",
					content: sentAs("Just explain it"),
				}),
			]),
		);
		expect(await pending(prepared.conversationId)).toEqual([]);
		await submit(
			prepared.conversationId,
			"Just explain it",
			prepared.runId,
			id,
		);
		expect(
			(await partsOf(prepared.conversationId))?.filter(
				(part) => part.type === "text" && part.text === "Just explain it",
			),
		).toHaveLength(1);
	});

	test("finishes the running tool and skips the rest of its batch", async () => {
		const prepared = await prepare();
		readHandler.mockImplementationOnce(async () => {
			await submit(prepared.conversationId, "Change direction", prepared.runId);
			return {
				error: undefined,
				data: {
					output: { done: true },
					summary: "Completed the document action.",
				},
			};
		});
		model.mockImplementationOnce(async (_context, input) => {
			await input.emit(start());
			await input.emit({
				type: "tool-call",
				id: "read",
				name: "test_read",
				input: {},
			});
			await input.emit({
				type: "tool-call",
				id: "write",
				name: "test_write",
				input: {},
			});
			return { error: undefined, data: { usage, connectionId } };
		});
		reply("Changed");
		expect(await executeRun(context, { runId: prepared.runId })).toMatchObject({
			data: { status: "completed" },
		});
		expect(readHandler).toHaveBeenCalledTimes(1);
		expect(writeHandler).not.toHaveBeenCalled();
		expect(await partsOf(prepared.conversationId)).toEqual(
			expect.arrayContaining([
				expect.objectContaining({
					type: "tool",
					id: "read",
					status: "complete",
					output: { done: true },
				}),
				expect.objectContaining({
					type: "tool",
					id: "write",
					status: "skipped",
				}),
			]),
		);
	});

	test("a stale steer becomes a follow-up instead of steering the next run", async () => {
		const prepared = await prepare();
		reply("Done");
		await executeRun(context, { runId: prepared.runId });
		const next = randomUUID();
		await submit(prepared.conversationId, "Next", undefined, next);
		await submit(prepared.conversationId, "Too late", prepared.runId);
		expect(await pending(prepared.conversationId)).toMatchObject([
			{ text: "Too late", delivery: { kind: "queue" } },
		]);
		reply("Next done");
		await executeRun(context, { runId: next });
		expect(model.mock.calls.at(-1)?.[1].messages).not.toContainEqual(
			expect.objectContaining({ content: "Too late" }),
		);
	});
});

test("concurrent idle submissions keep both messages", async () => {
	const prepared = await prepare();
	reply("Done");
	await executeRun(context, { runId: prepared.runId });
	const ids = [randomUUID(), randomUUID()];
	const results = await Promise.all(
		ids.map((inputId, index) =>
			submitInput(context, {
				conversationId: prepared.conversationId,
				userId,
				inputId,
				text: `Message ${index}`,
				delivery: { kind: "queue" },
			}),
		),
	);
	expect(results.every((result) => !result.error)).toBe(true);
	const conversation = await getConversation(context, {
		id: prepared.conversationId,
		userId,
	});
	expect(conversation.data?.inputs).toHaveLength(1);
	expect(ids).toContain(conversation.data?.latestRun?.id);
});

test("a lost steering acknowledgment does not inject the correction twice", async () => {
	const prepared = await prepare();
	const id = randomUUID();
	model.mockImplementationOnce(async (_context, input) => {
		await input.emit(start());
		//* a proposed tool gives the run a point to take the steer before finishing
		await input.emit({
			type: "tool-call",
			id: "read",
			name: "test_read",
			input: {},
		});
		await submitInput(context, {
			conversationId: prepared.conversationId,
			userId,
			inputId: id,
			text: "Correction",
			delivery: { kind: "steer", targetRunId: prepared.runId },
		});
		return { error: undefined, data: { usage, connectionId } };
	});
	const ack = vi
		.spyOn(AgentInputsRepository.prototype, "acknowledge")
		.mockResolvedValueOnce({
			data: undefined,
			error: {
				type: "basic",
				status: 500,
				message: copy.literal("Lost acknowledgment"),
			},
		});
	expect(
		(await executeRun(context, { runId: prepared.runId })).error,
	).toBeDefined();
	ack.mockRestore();
	const Runs = new AgentRunsRepository(context.db);
	await Runs.transition({
		runId: prepared.runId,
		from: ["running"],
		status: "interrupted",
		now: new Date().toISOString(),
	});
	reply("Corrected");
	expect(await executeRun(context, { runId: prepared.runId })).toMatchObject({
		data: { status: "completed" },
	});
	expect(
		model.mock.calls
			.at(-1)?.[1]
			.messages.filter(
				(message) =>
					message.role === "user" &&
					typeof message.content === "string" &&
					message.content.startsWith("Correction\n\n"),
			),
	).toHaveLength(1);
	expect(
		(await partsOf(prepared.conversationId))?.filter(
			(part) => part.type === "text" && part.text === "Correction",
		),
	).toHaveLength(1);
	expect(
		(await getInputs(context, { conversationId: prepared.conversationId }))
			.data,
	).toEqual([]);
});

test("steering accepted as the run finishes falls back to the queue", async () => {
	const prepared = await prepare();
	const id = randomUUID();
	model.mockImplementationOnce(async (_ctx, input) => {
		await input.emit(start());
		await input.emit({ type: "text-delta", text: "Done" });
		// Acceptance read the active run after its last steering check, just before it finished.
		const Inputs = new AgentInputsRepository(context.db);
		await Inputs.submit({
			id,
			conversationId: prepared.conversationId,
			userId,
			text: "Late correction",
			targetRunId: prepared.runId,
		});
		return { error: undefined, data: { usage, connectionId } };
	});
	expect(await executeRun(context, { runId: prepared.runId })).toMatchObject({
		data: { status: "completed" },
	});
	expect((await selectRun(id))?.status).toBe("queued");
	reply("Follow up");
	await executeRun(context, { runId: id });
	expect(model.mock.calls.at(-1)?.[1].messages).toContainEqual(
		expect.objectContaining({
			role: "user",
			content: sentAs("Late correction"),
		}),
	);
});

describe("runs acting as the system", () => {
	const prepareSystem = async () => {
		const conversation = await insertConversation(context, {
			agentKey: testAgent.key,
			userId: null,
		});
		if (conversation.error) throw new Error(JSON.stringify(conversation.error));
		const run = await startRun(context, {
			userId: null,
			conversationId: conversation.data.id,
			text: "Audit",
			runId: randomUUID(),
		});
		if (run.error) throw run.error;
		return { runId: run.data.runId, conversationId: conversation.data.id };
	};

	test("tools that would ask are refused instead of pausing", async () => {
		const prepared = await prepareSystem();
		callTool({
			id: "system-confirmation",
			name: confirmationTool.key,
			input: {},
		});
		reply("Done");
		expect(await executeRun(context, { runId: prepared.runId })).toMatchObject({
			data: { status: "completed" },
		});
		expect(writeHandler).not.toHaveBeenCalled();
		expect(await partsOf(prepared.conversationId)).toContainEqual(
			expect.objectContaining({
				type: "tool",
				id: "system-confirmation",
				output: {
					error: context.translate("server:agent.tool.confirmation.unattended"),
				},
			}),
		);
	});

	test("writes retain the system authority", async () => {
		const prepared = await prepareSystem();
		callTool({ id: "system-write", name: writeTool.key, input: {} });
		reply("Written");
		expect(await executeRun(context, { runId: prepared.runId })).toMatchObject({
			data: { status: "completed" },
		});
		expect(writeHandler).toHaveBeenCalledWith(
			expect.objectContaining({
				execution: expect.objectContaining({
					authority: expect.objectContaining({ principal: { type: "system" } }),
				}),
			}),
		);
	});

	test("tools that wait on a person are left out", async () => {
		const prepared = await prepareSystem();
		reply("Done");
		await executeRun(context, { runId: prepared.runId });
		const offered = model.mock.calls
			.at(-1)?.[1]
			.tools.map((tool: { name: string }) => tool.name);
		expect(offered).toContain(writeTool.key);
		expect(offered).toContain(skippableTool.key);
		expect(offered).not.toContain(selectionTool.key);
		expect(offered).not.toContain("lucid_user_ask");
	});

	test("skippable questions are skipped outside routines too", async () => {
		skippableHandler.mockClear();
		const prepared = await prepareSystem();
		callTool({
			id: "system-skippable",
			name: skippableTool.key,
			input: { ask: true },
		});
		reply("Done");
		expect(await executeRun(context, { runId: prepared.runId })).toMatchObject({
			data: { status: "completed" },
		});
		expect(skippableHandler).toHaveBeenCalledWith({ response: undefined });
	});

	test("a steer from someone else becomes a follow-up that acts for them", async () => {
		const prepared = await prepareSystem();
		const id = randomUUID();
		await submitInput(context, {
			conversationId: prepared.conversationId,
			userId,
			inputId: id,
			text: "Also check the blog",
			delivery: { kind: "steer", targetRunId: prepared.runId },
		});
		expect(
			(await getInputs(context, { conversationId: prepared.conversationId }))
				.data,
		).toMatchObject([{ id, delivery: { kind: "queue" } }]);

		reply("Done");
		await executeRun(context, { runId: prepared.runId });
		const Runs = new AgentRunsRepository(context.db);
		expect(
			(
				await Runs.selectSingle({
					select: ["user_id"],
					where: [{ key: "id", operator: "=", value: id }],
				})
			).data,
		).toEqual({ user_id: userId });
	});
});

test("input cannot take the ID of another chat's run", async () => {
	const first = await prepare();
	const second = await prepare();
	const submitted = await submitInput(context, {
		conversationId: second.conversationId,
		userId,
		inputId: first.runId,
		text: "Reused",
		delivery: { kind: "queue" },
	});
	expect(submitted.error?.status).toBe(409);
});

vi.mock(
	"../../libs/lucid-remote/services/get-agent-models/index.js",
	async () => {
		const { agentModelCatalog, mockAgentModels } =
			await import("../../utils/test-helpers/agent-models.js");
		return {
			default: mockAgentModels(() => ({
				...agentModelCatalog,
				models: agentModelCatalog.models.map((model) =>
					model.id === "test-model"
						? { ...model, inputTokenLimit, toolLimit }
						: model,
				),
			})),
		};
	},
);

describe("saved model choices", () => {
	test("a change applies to the next run while a started run keeps its model", async () => {
		const prepared = await prepare();
		const changed = await updateConversation(context, {
			id: prepared.conversationId,
			userId,
			modelSelection: { modelId: "small-model" },
		});
		expect(changed.data?.modelSelection).toEqual({
			modelId: "small-model",
			reasoningEffort: null,
		});
		reply("Hello from the original model.");
		await executeRun(context, { runId: prepared.runId });
		expect(model.mock.calls[0]?.[1].selection).toEqual({
			modelId: "test-model",
			reasoningEffort: "low",
		});

		const next = await startRun(context, {
			conversationId: prepared.conversationId,
			userId,
			runId: randomUUID(),
			text: "Continue.",
		});
		expect(next.error).toBeUndefined();
		const AgentRuns = new AgentRunsRepository(context.db);
		const saved = await AgentRuns.selectSingle({
			select: ["checkpoint"],
			where: [{ key: "id", operator: "=", value: next.data?.runId ?? "" }],
		});
		expect(saved.data?.checkpoint?.selection).toEqual({
			modelId: "small-model",
			reasoningEffort: null,
		});
	});

	test("rejects a model the agent does not offer", async () => {
		const prepared = await prepare();
		const rejected = await updateConversation(context, {
			id: prepared.conversationId,
			userId,
			modelSelection: { modelId: "retired-model" },
		});
		expect(rejected.error?.status).toBe(400);
	});
});

test("chats follow shared and personal memories, and see changes from the next request", async () => {
	await context.db.kysely
		.insertInto("lucid_agent_memories")
		.values([
			{
				id: randomUUID(),
				owner_user_id: null,
				content: "Use British spelling.",
			},
			{ id: randomUUID(), owner_user_id: userId, content: "Reply briefly." },
		])
		.execute();
	const prepared = await prepare({ agentKey: webAgent.key });
	model.mockImplementationOnce(async (_ctx, input) => {
		await input.emit(start());
		await input.emit({
			type: "tool-call",
			id: "progress",
			name: "lucid_progress_share",
			input: { message: "Working on it." },
		});
		await context.db.kysely
			.deleteFrom("lucid_agent_memories")
			.where("content", "=", "Reply briefly.")
			.execute();
		return { error: undefined, data: { usage, connectionId } };
	});
	reply("Done.");
	await executeRun(context, { runId: prepared.runId });
	await context.db.kysely.deleteFrom("lucid_agent_memories").execute();

	const [first, second] = model.mock.calls.map(([, input]) => input);
	expect(first?.instructions).toContain("Use British spelling.");
	expect(first?.instructions).toContain("Reply briefly.");
	expect(first?.tools.map((tool) => tool.name)).toContain(
		"lucid_memories_save",
	);
	expect(second?.instructions).toContain("Use British spelling.");
	expect(second?.instructions).not.toContain("Reply briefly.");
});

test("web tools use normal transcript rows and persist non-model usage", async () => {
	const prepared = await prepare({ agentKey: webAgent.key });
	const feature = { key: "web.search", version: "v1" };
	const output = {
		results: [
			{
				url: "https://example.com/docs",
				title: "Docs",
				publishedAt: null,
				excerpts: ["Public documentation"],
			},
		],
	};
	remoteRequest.mockResolvedValue({
		error: undefined,
		data: {
			json: {
				data: {
					requestId: randomUUID(),
					mode: "sync",
					feature,
					output,
					usage: {
						kind: "web",
						operation: "search",
						provider: "parallel",
						requests: 1,
						model: null,
						tokens: null,
						providerRequestId: "search_1",
						cost: { creditsCharged: "12" },
					},
				},
			},
		},
	});
	callTool({
		id: "search-call",
		name: "lucid_web_search",
		input: { query: "Example docs" },
	});
	reply("Found the docs.");
	const events: AgentStreamEvent[] = [];
	const result = await executeRun(context, {
		runId: prepared.runId,
		emit: async (event) => {
			events.push(event);
		},
	});
	expect(result.error).toBeUndefined();
	const webCalls = remoteRequest.mock.calls.filter(
		([, options]) => options.body?.feature?.key === "web.search",
	);
	expect(webCalls).toHaveLength(1);
	expect(webCalls[0]?.[1]).toMatchObject({
		retries: 0,
		body: {
			feature,
			actor: { type: "user", id: userId },
			context: { query: "Example docs" },
		},
	});
	expect(events).toContainEqual(
		expect.objectContaining({
			type: "tool",
			key: "lucid_web_search",
			status: "running",
		}),
	);
	expect(await partsOf(prepared.conversationId)).toContainEqual(
		expect.objectContaining({
			type: "tool",
			key: "lucid_web_search",
			status: "complete",
			output,
		}),
	);
	const AiGenerations = new AiGenerationsRepository(context.db);
	const usage = await AiGenerations.usageByRuns([prepared.runId]);
	//* two model calls at 1 credit and one web search at 12
	expect(usage.data).toMatchObject([{ model_calls: 2, credits: 14 }]);
});

test("every attempt at one web call reuses its key, so a resumed run never pays twice", async () => {
	const prepared = await prepare({ agentKey: webAgent.key });
	remoteRequest.mockResolvedValue(webResponse("search", { results: [] }));
	const attempt = (callId: string) =>
		runWebResearch(context, {
			execution: {
				authority: {
					principal: { type: "user", userId },
					permissions: [],
					superAdmin: false,
				},
				actor: { type: "user", userId, agentRunId: prepared.runId },
				signal: new AbortController().signal,
				operationId: `${prepared.runId}:${callId}`,
				run: {
					id: prepared.runId,
					conversationId: prepared.conversationId,
					agentKey: webAgent.key,
				},
			},
			request: {
				feature: { key: "web.search", version: "v1" },
				sessionId: prepared.conversationId,
				input: [],
				context: { query: "Public docs", maxResults: 5 },
			},
		});
	for (const callId of ["search", "search", "other"]) await attempt(callId);

	const keys = webCalls().map(
		([, options]) => options.headers["Idempotency-Key"],
	);
	expect(keys[0]).toBe(keys[1]);
	expect(keys[2]).not.toBe(keys[0]);
	const AiGenerations = new AiGenerationsRepository(context.db);
	const billed = await AiGenerations.usageByRuns([prepared.runId]);
	expect(billed.data).toContainEqual(
		expect.objectContaining({ model_calls: 0, credits: 24 }),
	);
});

const webResponse = (
	operation: "search" | "fetch",
	output: Record<string, unknown>,
) => ({
	error: undefined,
	data: {
		json: {
			data: {
				requestId: randomUUID(),
				mode: "sync",
				feature: { key: `web.${operation}`, version: "v1" },
				output,
				usage: {
					kind: "web",
					operation,
					provider: "parallel",
					requests: 1,
					model: null,
					tokens: null,
					providerRequestId: `${operation}_${randomUUID()}`,
					cost: { creditsCharged: "12" },
				},
			},
		},
	},
});
const webCalls = () =>
	remoteRequest.mock.calls.filter(([, options]) =>
		options.body?.feature?.key.startsWith("web."),
	);

test("confirm actions asks before web research and runs it once confirmed", async () => {
	const prepared = await prepare({
		agentKey: webAgent.key,
		confirmationMode: "confirm-all",
	});
	remoteRequest.mockResolvedValue(webResponse("search", { results: [] }));
	callTool({
		id: "confirmed-search",
		name: "lucid_web_search",
		input: { query: "Example docs" },
	});
	expect(await executeRun(context, { runId: prepared.runId })).toMatchObject({
		data: { status: "waiting" },
	});
	expect(webCalls()).toHaveLength(0);
	reply("Nothing found.");
	expect(
		await executeRun(context, {
			runId: prepared.runId,
			answer: {
				interactionId: await interactionId(prepared.conversationId),
				action: "submit",
				response: {},
				userId,
			},
		}),
	).toMatchObject({ data: { status: "completed" } });
	expect(webCalls()).toHaveLength(1);
});

test("reads only pages whose URL already appeared in the chat", async () => {
	const prepared = await prepare({
		agentKey: webAgent.key,
		confirmationMode: "automatic",
		text: "Summarize example.com/about for me.",
	});
	const page = {
		url: "https://example.com/docs",
		title: "Docs",
		publishedAt: null,
		content: "Public documentation",
		contentType: "page",
		truncated: false,
	};
	remoteRequest.mockImplementation(async (_path, options) =>
		options.body?.feature?.key === "web.search"
			? webResponse("search", {
					results: [{ ...page, excerpts: ["Public documentation"] }],
				})
			: webResponse("fetch", { ...page, url: options.body?.context?.url }),
	);
	callTool({
		id: "search",
		name: "lucid_web_search",
		input: { query: "Example docs" },
	});
	callTool({
		id: "from-message",
		name: "lucid_web_read",
		input: { url: "https://www.example.com/about/" },
	});
	callTool({
		id: "from-result",
		name: "lucid_web_read",
		input: { url: "https://example.com/docs" },
	});
	callTool({
		id: "with-data",
		name: "lucid_web_read",
		input: { url: "https://example.com/about?token=secret" },
	});
	reply("Done.");
	expect(await executeRun(context, { runId: prepared.runId })).toMatchObject({
		data: { status: "completed" },
	});
	expect(
		webCalls()
			.filter(([, options]) => options.body.feature.key === "web.fetch")
			.map(([, options]) => options.body.context),
	).toEqual([
		expect.objectContaining({
			url: "https://www.example.com/about/",
			maxChars: 20_000,
		}),
		expect.objectContaining({ url: "https://example.com/docs" }),
	]);
	expect(await partsOf(prepared.conversationId)).toContainEqual(
		expect.objectContaining({
			id: "with-data",
			status: "failed",
			output: { error: context.translate("server:agent.web.url.unseen") },
		}),
	);

	const details = await getConversationDetails(context, {
		id: prepared.conversationId,
		userId,
	});
	const AiGenerations = new AiGenerationsRepository(context.db);
	const session = await AiGenerations.selectSession({
		type: "agent",
		id: prepared.conversationId,
	});
	expect(session.data).toMatchObject({ requests: 8, failed: 0, pending: 0 });
	expect(
		Number(session.data?.web_searches) + Number(session.data?.web_fetches),
	).toBe(3);
	expect(details.data).toMatchObject({
		sources: [
			{
				url: "https://example.com/docs",
				read: true,
			},
			{ url: "https://www.example.com/about/", read: true },
		],
	});
});

test("a run stops before calling a model that accepts fewer tools than the agent offers", async () => {
	toolLimit = 2;
	const prepared = await prepare();
	expect(await executeRun(context, { runId: prepared.runId })).toMatchObject({
		data: { status: "failed" },
	});
	expect(model).not.toHaveBeenCalled();
});

test("confirm-all asks before media analysis starts", async () => {
	const prepared = await prepare({
		confirmationMode: "confirm-all",
		agentKey: webAgent.key,
	});
	callTool({
		id: "analyze-file",
		name: "lucid_media_analyze",
		input: {
			mediaId: 1,
			question: "Summarize this file",
		},
	});
	expect(await executeRun(context, { runId: prepared.runId })).toMatchObject({
		data: { status: "waiting" },
	});
	expect(
		remoteRequest.mock.calls.filter(
			([, options]) => options.body?.feature?.key === "media.analyze",
		),
	).toHaveLength(0);
	expect(await partsOf(prepared.conversationId)).toContainEqual(
		expect.objectContaining({
			type: "widget",
			interaction: expect.objectContaining({
				confirmation: {
					toolKey: "lucid_media_analyze",
					input: {
						mediaId: 1,
						question: "Summarize this file",
					},
				},
			}),
		}),
	);
});

test("retrying a failed chat answers again without adding a message", async () => {
	const prepared = await prepare({ text: "Summarize the homepage" });
	model.mockImplementationOnce(async () => ({
		data: undefined,
		error: {
			type: "basic",
			status: 400,
			message: copy("server:agent.connection.failed"),
		},
	}));
	expect(await executeRun(context, { runId: prepared.runId })).toMatchObject({
		data: { status: "failed" },
	});
	const Messages = new AgentMessagesRepository(context.db);
	const before = await Messages.selectLatest({
		conversationId: prepared.conversationId,
		limit: 20,
	});

	const retried = await retryConversation(context, {
		conversationId: prepared.conversationId,
		userId,
		runId: randomUUID(),
	});
	assert(retried.data, JSON.stringify(retried.error));
	reply("The homepage covers our services.");
	expect(
		await executeRun(context, { runId: retried.data.runId }),
	).toMatchObject({ data: { status: "completed" } });
	expect(model.mock.calls.at(-1)?.[1].messages.at(-1)).toEqual({
		role: "user",
		content: sentAs("Summarize the homepage"),
	});
	const after = await Messages.selectLatest({
		conversationId: prepared.conversationId,
		limit: 20,
	});
	expect(after.data?.filter((message) => message.role === "user")).toHaveLength(
		before.data?.filter((message) => message.role === "user").length ?? 0,
	);

	expect(
		(
			await retryConversation(context, {
				conversationId: prepared.conversationId,
				userId,
				runId: randomUUID(),
			})
		).error?.status,
	).toBe(409);
});

describe("interactive tools", () => {
	test("a handler can ask again, and each question is saved before the tool finishes", async () => {
		const prepared = await prepare();
		callTool({ id: "steps", name: stepTool.key, input: {} });
		expect(await executeRun(context, { runId: prepared.runId })).toMatchObject({
			data: { status: "waiting" },
		});
		expect(
			(await selectRun(prepared.runId))?.checkpoint?.pending?.widget.data,
		).toEqual({ step: 1 });

		const first = await interactionId(prepared.conversationId);
		expect(
			await executeRun(context, {
				runId: prepared.runId,
				answer: {
					interactionId: first,
					action: "submit",
					response: { value: "one" },
					userId,
				},
			}),
		).toMatchObject({ data: { status: "waiting" } });
		expect(
			(await selectRun(prepared.runId))?.checkpoint?.pending?.widget,
		).toMatchObject({
			key: stepTool.interaction?.key,
			data: { step: 2 },
			interaction: {
				title: { type: "lucid.literal", value: "Second question" },
				toolCallId: "steps",
			},
		});

		const second = await interactionId(prepared.conversationId);
		expect(second).not.toBe(first);
		reply("Done");
		expect(
			await executeRun(context, {
				runId: prepared.runId,
				answer: {
					interactionId: second,
					action: "submit",
					response: { value: "two" },
					userId,
				},
			}),
		).toMatchObject({ data: { status: "completed" } });
		expect(stepHandler).toHaveBeenCalledTimes(2);

		const parts = await partsOf(prepared.conversationId);
		expect(
			parts?.filter(
				(part) => part.type === "widget" && part.key === "test-steps",
			),
		).toHaveLength(2);
		expect(parts).toContainEqual(
			expect.objectContaining({
				type: "tool",
				id: "steps",
				status: "complete",
				output: { answer: { value: "two" } },
			}),
		);
	});

	test("a screen tool confirms on its own first, and its answered screen calls leave the transcript", async () => {
		const prepared = await prepare({ confirmationMode: "confirm-all" });
		callTool({ id: "screen", name: screenTool.key, input: {} });
		expect(await executeRun(context, { runId: prepared.runId })).toMatchObject({
			data: { status: "waiting" },
		});
		//* The browser answers automatically, so required confirmation must happen first.
		expect(
			(await selectRun(prepared.runId))?.checkpoint?.pending?.widget,
		).toMatchObject({
			key: constants.agent.widgets.confirmation,
			interaction: { confirmation: { toolKey: screenTool.key } },
		});

		expect(
			await executeRun(context, {
				runId: prepared.runId,
				answer: {
					interactionId: await interactionId(prepared.conversationId),
					action: "submit",
					response: {},
					userId,
				},
			}),
		).toMatchObject({ data: { status: "waiting" } });
		const screenCall = (await selectRun(prepared.runId))?.checkpoint?.pending
			?.widget;
		expect(screenCall).toMatchObject({
			key: constants.agent.widgets.screen,
			data: { action: "read" },
		});
		expect(screenCall?.interaction.confirmation).toBeUndefined();
		expect(screenHandler).not.toHaveBeenCalled();

		reply("Done");
		expect(
			await executeRun(context, {
				runId: prepared.runId,
				answer: {
					interactionId: await interactionId(prepared.conversationId),
					action: "submit",
					response: { status: "done" },
					userId,
				},
			}),
		).toMatchObject({ data: { status: "completed" } });
		expect(screenHandler).toHaveBeenCalledOnce();

		const parts = await partsOf(prepared.conversationId);
		expect(
			parts?.filter(
				(part) =>
					part.type === "widget" && part.key === constants.agent.widgets.screen,
			),
		).toEqual([]);
		expect(parts).toContainEqual(
			expect.objectContaining({
				type: "widget",
				key: constants.agent.widgets.confirmation,
			}),
		);
		expect(parts).toContainEqual(
			expect.objectContaining({
				type: "tool",
				id: "screen",
				status: "complete",
			}),
		);
	});

	test.each([
		{ stop: "before its tool runs", event: "widget", ran: false },
		{ stop: "after its tool runs", event: "start", ran: true },
	])(
		"a retry that resubmits a saved answer carries on without answering again, when the slice stopped $stop",
		async ({ event: stopAt, ran }) => {
			const prepared = await prepare();
			callTool({ id: "saved-answer", name: confirmationTool.key, input: {} });
			expect(
				await executeRun(context, { runId: prepared.runId }),
			).toMatchObject({
				data: { status: "waiting" },
			});
			const answer = {
				interactionId: await interactionId(prepared.conversationId),
				action: "submit" as const,
				response: {},
				userId,
			};

			expect(
				await executeRun(context, {
					runId: prepared.runId,
					answer,
					emit: async (event) => {
						if (event.type === stopAt) throw new Error("Stopped");
					},
				}),
			).toMatchObject({ data: { status: "interrupted" } });
			expect(writeHandler).toHaveBeenCalledTimes(ran ? 1 : 0);

			reply("Done");
			expect(
				await executeRun(context, { runId: prepared.runId, answer }),
			).toMatchObject({ data: { status: "completed" } });
			expect(writeHandler).toHaveBeenCalledOnce();
		},
	);

	test("a write that asks again isn't treated as interrupted when the person answers", async () => {
		const prepared = await prepare();
		callTool({ id: "step-write", name: stepWriteTool.key, input: {} });
		await executeRun(context, { runId: prepared.runId });
		expect(
			await executeRun(context, {
				runId: prepared.runId,
				answer: {
					interactionId: await interactionId(prepared.conversationId),
					action: "submit",
					response: { value: "one" },
					userId,
				},
			}),
		).toMatchObject({ data: { status: "waiting" } });
		expect(
			(await selectRun(prepared.runId))?.checkpoint?.inFlightWrite,
		).toBeUndefined();

		reply("Done");
		expect(
			await executeRun(context, {
				runId: prepared.runId,
				answer: {
					interactionId: await interactionId(prepared.conversationId),
					action: "submit",
					response: { value: "two" },
					userId,
				},
			}),
		).toMatchObject({ data: { status: "completed" } });
		expect(await partsOf(prepared.conversationId)).toContainEqual(
			expect.objectContaining({
				type: "tool",
				id: "step-write",
				status: "complete",
			}),
		);
	});

	test("a skippable question is skipped when the tool proceeds, and confirmation is still asked", async () => {
		skippableHandler.mockClear();
		const prepared = await prepare({ confirmationMode: "confirm-all" });
		callTool({
			id: "skippable",
			name: skippableTool.key,
			input: { ask: false },
		});
		expect(await executeRun(context, { runId: prepared.runId })).toMatchObject({
			data: { status: "waiting" },
		});
		expect(
			(await selectRun(prepared.runId))?.checkpoint?.pending?.widget.key,
		).toBe(constants.agent.widgets.confirmation);
		expect(skippableHandler).not.toHaveBeenCalled();

		reply("Done");
		expect(
			await executeRun(context, {
				runId: prepared.runId,
				answer: {
					interactionId: await interactionId(prepared.conversationId),
					action: "submit",
					response: {},
					userId,
				},
			}),
		).toMatchObject({ data: { status: "completed" } });
		expect(skippableHandler).toHaveBeenCalledWith({ response: undefined });
	});

	test("routines never stop for a skippable question", async () => {
		skippableHandler.mockClear();
		const routine = await createRoutine(context, {
			agentKey: testAgent.key,
			userId,
			label: "Skippable question",
			instructions: "Pick a value",
			schedule: { cron: "0 9 * * 1", timezone: "UTC" },
			events: [],
			enabled: false,
		});
		if (routine.error) throw routine.error;
		const prepared = await prepare({
			routineId: routine.data.id,
			confirmationMode: "automatic",
		});
		callTool({
			id: "skippable",
			name: skippableTool.key,
			input: { ask: true },
		});
		finishRun({ outcome: "done", summary: "Done" });
		expect(await executeRun(context, { runId: prepared.runId })).toMatchObject({
			data: { status: "completed" },
		});
		expect(skippableHandler).toHaveBeenCalledWith({ response: undefined });
	});

	test("a failed run marks its unfinished calls failed instead of leaving them waiting", async () => {
		const prepared = await prepare();
		callTool({ id: "step-write", name: stepWriteTool.key, input: {} });
		await executeRun(context, { runId: prepared.runId });
		//* Simulate the in-flight write left by an interrupted run.
		const Runs = new AgentRunsRepository(context.db);
		const run = await selectRun(prepared.runId);
		assert(run?.checkpoint);
		await Runs.updateSingle({
			where: [{ key: "id", operator: "=", value: prepared.runId }],
			data: {
				checkpoint: {
					...run.checkpoint,
					pending: undefined,
					inFlightWrite: "step-write",
				},
				status: "queued",
			},
		});
		expect(await executeRun(context, { runId: prepared.runId })).toMatchObject({
			data: { status: "failed" },
		});
		expect(await partsOf(prepared.conversationId)).toContainEqual(
			expect.objectContaining({
				type: "tool",
				id: "step-write",
				status: "failed",
				output: {
					error: context.translate("server:agent.run.write.interrupted"),
				},
			}),
		);
	});

	test("a canceled screen call leaves the reply and tells the model the screen closed", async () => {
		const prepared = await prepare();
		callTool({ id: "screen-cancel", name: screenTool.key, input: {} });
		await executeRun(context, { runId: prepared.runId });
		reply("Done");
		expect(
			await executeRun(context, {
				runId: prepared.runId,
				answer: {
					interactionId: await interactionId(prepared.conversationId),
					action: "cancel",
					response: {},
					userId,
				},
			}),
		).toMatchObject({ data: { status: "completed" } });
		const parts = await partsOf(prepared.conversationId);
		expect(
			parts?.filter(
				(part) =>
					part.type === "widget" && part.key === constants.agent.widgets.screen,
			),
		).toEqual([]);
		expect(parts).toContainEqual(
			expect.objectContaining({
				type: "tool",
				id: "screen-cancel",
				status: "failed",
				output: {
					error: context.translate("server:agent.screen.unavailable.closed"),
				},
			}),
		);
	});

	test("a write waiting on a follow-up question saves as running", async () => {
		const prepared = await prepare();
		callTool({ id: "step-running", name: stepWriteTool.key, input: {} });
		await executeRun(context, { runId: prepared.runId });
		await executeRun(context, {
			runId: prepared.runId,
			answer: {
				interactionId: await interactionId(prepared.conversationId),
				action: "submit",
				response: { value: "one" },
				userId,
			},
		});
		expect(await partsOf(prepared.conversationId)).toContainEqual(
			expect.objectContaining({
				type: "tool",
				id: "step-running",
				status: "running",
			}),
		);
	});
});
