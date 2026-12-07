import { expect, test, vi } from "vitest";
import z from "zod";
import defineAgent from "../agent/define-agent.js";
import lucidAgent from "../agent/lucid-agent.js";
import checkToolDefinitions from "../config/checks/check-tool-definitions.js";
import processConfig from "../config/process-config.js";
import type DatabaseAdapter from "../db/adapter-base.js";
import defineAgentTool from "./define-agent-tool.js";
import defineMcpTool from "./define-mcp-tool.js";
import { agentTools, mcpTools } from "./lucid-tools.js";
import { getMcpToolRegistry, isToolDefinition } from "./registry.js";
import type { AgentToolDefinition, ToolSchema } from "./types.js";

const adapter = {
	connect: vi.fn(),
	inferSchema: vi.fn(),
	dropAllTables: vi.fn(),
} as unknown as DatabaseAdapter;

const echo = defineMcpTool({
	key: "test_echo",
	description: "Echoes text",
	input: z.object({ message: z.string() }),
	output: z.object({ message: z.string() }),
	scopes: [],
	handler: async ({ input }) => ({
		output: input,
	}),
});
const pluginTool = defineMcpTool({
	key: "plugin_dummy",
	description: "Returns a dummy value",
	input: z.object({}),
	output: z.object({ ok: z.boolean() }),
	scopes: [],
	handler: async () => ({
		output: { ok: true },
	}),
});
const agentEcho = defineAgentTool({
	key: "test_echo",
	description: "Agent echo",
	input: z.object({}),
	output: z.object({}),
	permissions: [],
	readOnly: true,
	handler: async () => ({ output: {}, summary: "Completed the test action." }),
});
const agent = (key: string, tools: AgentToolDefinition[] = [agentEcho]) =>
	defineAgent({ key, label: "Test", description: "Test", tools });

test("plugins can add MCP tools and agents while configuring", async () => {
	const config = await processConfig(
		{
			url: "http://localhost:6543",
			secrets: "a".repeat(64),
			mcp: { tools: [echo] },
			ai: {
				agents: [agent("configured")],
			},
			plugins: [
				{
					key: "test-plugin",
					configure: (draft) => {
						draft.mcp.tools.push(pluginTool);
						draft.ai.agents.push(agent("plugin"));
					},
				},
			],
		},
		{ resolvedDb: adapter, skipValidation: true },
	);
	expect(config.mcp.enabled).toBe(true);
	expect([...getMcpToolRegistry(config).keys()]).toEqual([
		"plugin_dummy",
		"test_echo",
	]);
	expect(config.ai.agents.map((agent) => agent.key)).toEqual([
		"configured",
		"plugin",
	]);
});

test("ai boolean shorthand keeps the remaining AI defaults and leaves MCP alone", async () => {
	const config = await processConfig(
		{
			url: "http://localhost:6543",
			secrets: "a".repeat(64),
			ai: false,
			mcp: { tools: [echo] },
		},
		{ resolvedDb: adapter, skipValidation: true },
	);
	expect(config.ai).toMatchObject({
		enabled: false,
		mediaGeneration: { image: { enabled: true } },
		agents: [lucidAgent],
	});
	expect(config.mcp).toEqual({ enabled: true, tools: [echo], skills: [] });
});

test("Lucid's agent passes config checks when no agents are given", async () => {
	const config = await processConfig(
		{ url: "http://localhost:6543", secrets: "a".repeat(64) },
		{ resolvedDb: adapter },
	);
	expect(config.ai.agents).toEqual([lucidAgent]);
});

test("keys are unique within a placement, which only holds its own target", async () => {
	const options = { resolvedDb: adapter };
	await expect(
		processConfig(
			{
				url: "http://localhost:6543",
				secrets: "a".repeat(64),
				mcp: { tools: [echo, echo] },
			},
			options,
		),
	).rejects.toThrow('MCP registers tool "test_echo" more than once.');
	await expect(
		processConfig(
			{
				url: "http://localhost:6543",
				secrets: "a".repeat(64),
				ai: {
					agents: [
						defineAgent({
							key: "test",
							label: "Test",
							description: "Test",
							// @ts-expect-error agents only accept agent tools
							tools: [echo],
						}),
					],
				},
			},
			options,
		),
	).rejects.toThrow(
		'Agent "test" tools must be created with defineTool and have an `agent` block.',
	);

	const config = await processConfig(
		{
			url: "http://localhost:6543",
			secrets: "a".repeat(64),
			mcp: { tools: [echo] },
			ai: { agents: [agent("one"), agent("two")] },
		},
		options,
	);
	expect(getMcpToolRegistry(config).get("test_echo")).toEqual(echo);
	expect(config.ai.agents[1]?.tools).toContainEqual(agentEcho);
});

test("a tool key can only be registered once in each placement", async () => {
	const options = { resolvedDb: adapter };
	await expect(
		processConfig(
			{
				url: "http://localhost:6543",
				secrets: "a".repeat(64),
				mcp: {
					tools: [mcpTools.collections.list(), mcpTools.collections.list()],
				},
			},
			options,
		),
	).rejects.toThrow(
		'MCP registers tool "lucid_collections_list" more than once.',
	);
	await expect(
		processConfig(
			{
				url: "http://localhost:6543",
				secrets: "a".repeat(64),
				ai: {
					agents: [
						agent("test", [
							agentTools.collections.list(),
							agentTools.collections.list(),
						]),
					],
				},
			},
			options,
		),
	).rejects.toThrow(
		'Agent "test" registers tool "lucid_collections_list" more than once.',
	);
});

test("interaction keys cannot use the prefix reserved for Lucid's own widgets, except a core tool's own key", async () => {
	const base = await processConfig(
		{ url: "http://localhost:6543", secrets: "a".repeat(64) },
		{ resolvedDb: adapter },
	);
	const picker = (key: string) =>
		defineAgentTool({
			key: "test_picker",
			description: "Picks",
			input: z.object({}),
			output: z.object({}),
			permissions: [],
			readOnly: true,
			interaction: {
				key,
				version: 1,
				data: z.object({}),
				response: () => z.object({}),
				prepare: async () => ({
					output: {},
					summary: "No selection was needed.",
				}),
			},
			handler: async () => ({
				output: {},
				summary: "Completed the test action.",
			}),
		});
	const check = (tool: AgentToolDefinition) => () =>
		checkToolDefinitions({
			...base,
			ai: {
				...base.ai,
				agents: [agent("test", [tool])],
			},
		});

	expect(check(picker("lucid-question"))).toThrow(
		'Agent tool "test_picker" needs an interaction key',
	);
	expect(check(picker("lucid-media-select"))).toThrow(
		'Agent tool "test_picker" needs an interaction key',
	);
	expect(check(picker("test-picker"))).not.toThrow();
	expect(check(agentTools.media.select())).not.toThrow();
});

test("only Lucid's own tools can use the lucid_ key prefix", async () => {
	const base = await processConfig(
		{ url: "http://localhost:6543", secrets: "a".repeat(64) },
		{ resolvedDb: adapter },
	);
	const checkAgent = (key: string) => () =>
		checkToolDefinitions({
			...base,
			ai: {
				...base.ai,
				agents: [
					agent("test", [
						defineAgentTool({
							key,
							description: "Saves a note",
							input: z.object({}),
							output: z.object({}),
							permissions: [],
							handler: async () => ({
								output: {},
								summary: "Saved the note.",
							}),
						}),
					]),
				],
			},
		});
	const checkMcp = (key: string) => () =>
		checkToolDefinitions({
			...base,
			mcp: {
				...base.mcp,
				tools: [
					defineMcpTool({
						key,
						description: "Reads a note",
						input: z.object({}),
						output: z.object({}),
						scopes: [],
						handler: async () => ({ output: {} }),
					}),
				],
			},
		});

	expect(checkAgent("lucid_notes")).toThrow(
		'Tool key "lucid_notes" is reserved.',
	);
	expect(checkMcp("lucid_notes")).toThrow(
		'Tool key "lucid_notes" is reserved.',
	);
	expect(checkAgent("notes")).not.toThrow();
	expect(checkMcp("notes")).not.toThrow();
});

test("recognizes tools from another copy of core, such as one a config loader evaluates", async () => {
	vi.resetModules();
	const { default: defineOtherTool } = await import("./define-mcp-tool.js");

	const tool = defineOtherTool({
		key: "test_other_copy",
		description: "Defined by another copy of core",
		input: z.object({}),
		output: z.object({}),
		scopes: [],
		handler: async () => ({ output: {} }),
	});

	expect(isToolDefinition(tool)).toBe(true);
});

test("tool schemas can come from any library with Standard JSON Schema support, and must describe objects", async () => {
	const base = await processConfig(
		{ url: "http://localhost:6543", secrets: "a".repeat(64) },
		{ resolvedDb: adapter },
	);
	const check = (input: ToolSchema) => () =>
		checkToolDefinitions({
			...base,
			mcp: {
				...base.mcp,
				tools: [
					defineMcpTool({
						key: "notes",
						description: "Reads a note",
						input,
						output: z.object({}),
						scopes: [],
						handler: async () => ({ output: {} }),
					}),
				],
			},
		});
	const schema = (jsonSchema: Record<string, unknown>): ToolSchema => ({
		"~standard": {
			version: 1,
			vendor: "example",
			validate: () => ({ value: {} }),
			jsonSchema: { input: () => jsonSchema, output: () => jsonSchema },
		},
	});

	expect(check(schema({ type: "object", properties: {} }))).not.toThrow();
	expect(
		check(z.object({ title: z.string() }).meta({ id: "NoteInput" })),
	).not.toThrow();
	expect(check(schema({ type: "string" }))).toThrow(
		'Tool "notes" needs an object input schema',
	);
	expect(
		check({
			"~standard": {
				version: 1,
				vendor: "example",
				validate: () => ({ value: {} }),
			},
		} as never),
	).toThrow(
		'Tool "notes" needs an input schema with Standard JSON Schema support',
	);
});
