import type { ContentBlock } from "@modelcontextprotocol/server";
import type { AdminCopyInput } from "../i18n/types.js";
import type { StandardSchemaV1 } from "../standard-schema/types.js";
import defineAgentTool from "./define-agent-tool.js";
import defineMcpTool from "./define-mcp-tool.js";
import type {
	AgentToolAnswer,
	AgentToolBaseOptions,
	AgentToolDefinition,
	AgentToolDescription,
	AgentToolListItem,
	AgentToolExecution,
	AgentToolInteraction,
	AgentToolResult,
	DefineInteractiveAgentToolOptions,
	McpToolAnnotations,
	McpToolDefinition,
	McpToolExecution,
	Tool,
	ToolHandler,
	ToolOptions,
	ToolSchema,
	ToolScopeOptions,
} from "./types.js";

type AgentExecution = AgentToolExecution & { surface: "agent" };
type McpExecution = McpToolExecution & { surface: "mcp" };

/** What a tool returns. A surface ignores the parts it has no use for. */
export type ToolResult<Output> = Pick<
	AgentToolResult<Output>,
	"output" | "widgets" | "changes"
> & {
	/** Agents only. Short, factual admin copy shown in the transcript, defaulting to the tool's label. */
	summary?: AdminCopyInput;
	/** MCP only. Replaces the default JSON text block, eg. to return an image. */
	content?: ContentBlock[];
};

/** What the tool is. Everything about how a surface offers it goes in that surface's block. */
type ToolBase<
	Key extends string,
	Input extends ToolSchema,
	Output extends ToolSchema,
	Description = string,
> = ToolOptions<Key, Input, Output, Description> & {
	/** The handler changes nothing, defaulting to false. Agents checkpoint writes; MCP clients are told it only reads. */
	readOnly?: boolean;
};

/** How agents are offered the tool. */
type ToolAgentBlock<Input extends ToolSchema> = Omit<
	AgentToolBaseOptions<string, Input, ToolSchema>,
	keyof ToolOptions<string, Input, ToolSchema> | "readOnly" | "parallelSafe"
> & {
	/** Allows independent reads to run concurrently. Only applies when the tool is `readOnly`. */
	parallelSafe?: boolean;
};

/** How MCP clients are offered the tool. */
type ToolMcpBlock<Input extends ToolSchema> = ToolScopeOptions<
	StandardSchemaV1.InferOutput<Input>
> & {
	scopes: McpToolDefinition["scopes"];
	/** Extra behavior hints. `readOnlyHint` comes from the tool's `readOnly`. */
	annotations?: Omit<McpToolAnnotations, "readOnlyHint">;
};

type Handler<
	Input extends ToolSchema,
	Output extends ToolSchema,
	Execution,
> = ToolHandler<
	StandardSchemaV1.InferOutput<Input>,
	ToolResult<StandardSchemaV1.InferOutput<Output>>,
	Execution
>;

/** Builds `defineTool`, with `core` marking the definitions as Lucid's own. */
const createDefineTool = (core: boolean) => {
	function defineTool<
		const Key extends string,
		Input extends ToolSchema,
		Output extends ToolSchema,
		Data extends StandardSchemaV1<unknown, Record<string, unknown>>,
		Response extends StandardSchemaV1<unknown, Record<string, unknown>>,
		Skippable extends boolean = false,
	>(
		options: ToolBase<Key, Input, Output, AgentToolDescription> & {
			agent: ToolAgentBlock<Input> &
				Pick<
					DefineInteractiveAgentToolOptions<
						Key,
						Input,
						Output,
						Data,
						Response,
						Skippable
					>,
					"interaction"
				>;
			mcp?: never;
			/** Handles an answer or a skipped interaction, and may ask again before writing anything. */
			handler: (
				args: Parameters<Handler<Input, Output, AgentExecution>>[0] &
					AgentToolAnswer<Data, Response, Skippable>,
			) =>
				| ToolResult<StandardSchemaV1.InferOutput<Output>>
				| AgentToolInteraction<StandardSchemaV1.InferInput<Data>>
				| Promise<
						| ToolResult<StandardSchemaV1.InferOutput<Output>>
						| AgentToolInteraction<StandardSchemaV1.InferInput<Data>>
				  >;
		},
	): Tool<Key, "agent">;
	function defineTool<
		const Key extends string,
		Input extends ToolSchema,
		Output extends ToolSchema,
	>(
		options: ToolBase<Key, Input, Output> & {
			agent: ToolAgentBlock<Input>;
			mcp: ToolMcpBlock<Input>;
			handler: Handler<Input, Output, AgentExecution | McpExecution>;
		},
	): Tool<Key, "agent" | "mcp">;
	function defineTool<
		const Key extends string,
		Input extends ToolSchema,
		Output extends ToolSchema,
	>(
		options: ToolBase<Key, Input, Output, AgentToolDescription> & {
			agent: ToolAgentBlock<Input>;
			mcp?: never;
			handler: Handler<Input, Output, AgentExecution>;
		},
	): Tool<Key, "agent">;
	function defineTool<
		const Key extends string,
		Input extends ToolSchema,
		Output extends ToolSchema,
	>(
		options: ToolBase<Key, Input, Output> & {
			agent?: never;
			mcp: ToolMcpBlock<Input>;
			handler: Handler<Input, Output, McpExecution>;
		},
	): Tool<Key, "mcp">;
	function defineTool(
		options: ToolBase<string, ToolSchema, ToolSchema, AgentToolDescription> & {
			agent?: ToolAgentBlock<ToolSchema> & {
				interaction?: DefineInteractiveAgentToolOptions<
					string,
					ToolSchema,
					ToolSchema,
					StandardSchemaV1<unknown, Record<string, unknown>>,
					StandardSchemaV1<unknown, Record<string, unknown>>,
					boolean
				>["interaction"];
			};
			mcp?: ToolMcpBlock<ToolSchema>;
			// oxlint-disable-next-line typescript/no-explicit-any -- the overloads type each handler; this signature only joins them
			handler: (args: any) => any;
		},
	) {
		const { agent, mcp, handler, readOnly, ...base } = options;
		const label = base.label ?? base.key.replaceAll("_", " ");

		return {
			type: "tool" as const,
			key: base.key,
			...(agent && {
				agent: defineAgentTool(
					{
						...base,
						...agent,
						...(readOnly
							? { readOnly: true, parallelSafe: agent.parallelSafe }
							: { readOnly: false }),
						handler: async (args) => {
							const result = await handler({
								...args,
								execution: { ...args.execution, surface: "agent" },
							});
							//* an interactive handler may ask again instead of finishing
							if ("interaction" in result) return result;
							return {
								output: result.output,
								summary: result.summary ?? label,
								widgets: result.widgets,
								changes: result.changes,
							};
						},
					} as Parameters<typeof defineAgentTool>[0],
					core,
				),
			}),
			...(mcp && {
				mcp: defineMcpTool(
					{
						...base,
						//* only tools with an `agent` block alone can vary their description
						description: String(base.description),
						...mcp,
						annotations: {
							...mcp.annotations,
							readOnlyHint: readOnly ?? false,
						},
						handler: async (args) => {
							const result = await handler({
								...args,
								execution: { ...args.execution, surface: "mcp" },
							});
							return { output: result.output, content: result.content };
						},
					},
					core,
				),
			}),
		};
	}

	return defineTool;
};

/**
 * Defines a tool once for agents, MCP clients or both.
 * The top level says what the tool is; an `agent` or `mcp` block says how that surface offers it,
 * and the tool is only offered on surfaces it has a block for. List it in an agent's `tools` or in `mcp.tools`.
 * Keys starting with `lucid_` are reserved for Lucid's own tools. `input` and `output` take object
 * schemas from any Standard Schema library with Standard JSON Schema support, such as Zod or ArkType.
 *
 * @example
 * ```ts
 * const echoTool = defineTool({
 *   key: "site_echo",
 *   label: "Echo message",
 *   description: "Return the supplied message unchanged.",
 *   input: z.object({ message: z.string() }),
 *   output: z.object({ message: z.string() }),
 *   readOnly: true,
 *   agent: { permissions: [] },
 *   mcp: { scopes: [] },
 *   handler: ({ input }) => ({ output: { message: input.message } }),
 * });
 * ```
 */
const defineTool = createDefineTool(false);

/** Defines one of Lucid's own tools. Only these can use the reserved `lucid_` key prefix and core widgets. */
export const defineCoreTool = createDefineTool(true);

export default defineTool;

const isTool = (value: unknown): value is Tool =>
	typeof value === "object" &&
	value !== null &&
	"type" in value &&
	value.type === "tool";

/** The agent definitions of a `tools` list, which may hold `defineTool` tools and bundles such as `agentTools.read()`. */
export const toAgentTools = (
	tools: readonly (AgentToolListItem | readonly AgentToolListItem[])[],
): AgentToolDefinition[] =>
	tools.flat().map((tool) => (tool.type === "tool" ? tool.agent : tool));

/** The MCP definitions of an `mcp.tools` list, leaving anything else for the config schema to reject. */
export const toMcpTools = (tools: readonly unknown[]): unknown[] =>
	tools.flat().map((tool) => (isTool(tool) && "mcp" in tool ? tool.mcp : tool));
