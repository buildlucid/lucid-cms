import type { ContentBlock } from "@modelcontextprotocol/server";
import type { ResolvedLucidConfig } from "../../types/config.js";
import type { LucidExternalAuth } from "../../types/hono.js";
import type {
	AgentResource,
	AgentScreen,
	AiAccessFeature,
	MediaGenerationType,
} from "../../types/response.js";
import type { JsonValue } from "../../utils/helpers/is-json-object.js";
import type {
	ServiceContext,
	ServiceResponse,
} from "../../utils/services/types.js";
import type { RunMode } from "../agent/types.js";
import type { AdminCopyInput, ResolvedAdminCopy } from "../i18n/types.js";
import type { Actor } from "../permission/actor.js";
import type { ExternalScope } from "../permission/external-scopes.js";
import type { Permission } from "../permission/types.js";
import type {
	StandardSchemaV1,
	StandardSchemaWithJson,
} from "../standard-schema/types.js";
import type { Toolkit } from "../toolkit/types.js";
import type { toolDefinitionInternal } from "./tool-definition-internal.js";

export type McpToolAuthority = Pick<LucidExternalAuth, "principal" | "scopes">;

/**
 * Object schema with Standard JSON Schema support for tool inputs or outputs. Models and MCP
 * clients receive its JSON Schema.
 */
export type ToolSchema = StandardSchemaWithJson<
	Record<string, unknown>,
	Record<string, unknown>
>;

/** Who an agent run acts for, with their current permissions. Routines defined in code act as the system. */
export type AgentToolAuthority = {
	principal: { type: "user"; userId: number } | { type: "system" };
	permissions: readonly Permission[];
	superAdmin: boolean;
};

export type McpToolExecution = {
	authority: McpToolAuthority;
	signal: AbortSignal;
};
export type AgentToolExecution = {
	authority: AgentToolAuthority;
	/** Pass to toolkit writes, eg. `toolkit.documents.updateSingle`, so they act for the run's principal and are attributed to the run. */
	actor: Actor;
	signal: AbortSignal;
	/** Stable per tool call. Use for idempotent writes. */
	operationId: string;
	/** Agent run making the call, with its principal available through `authority.principal`. */
	run: {
		id: string;
		conversationId: string;
		agentKey: string;
	};
	/** The admin screen that originated the person's latest message. */
	screen?: AgentScreen;
};

/**
 * Internal execution carrying a saved interaction answer.
 * @remarks Interactive handlers receive parsed `data` and `response`.
 */
export type AgentToolInvocation = AgentToolExecution & {
	answer?: {
		data: Record<string, unknown>;
		response: Record<string, unknown>;
	};
};

/** MCP behavior hints accompanying the tool's `label`. */
export type McpToolAnnotations = {
	/** The tool does not change anything. */
	readOnlyHint?: boolean;
	/** Indicates destructive writes that may remove or overwrite data. */
	destructiveHint?: boolean;
	/** Indicates writes whose repeated calls with identical input have no further effect. */
	idempotentHint?: boolean;
	/** The tool reaches beyond Lucid, eg. the public web. */
	openWorldHint?: boolean;
};

export type McpToolResult<Output> = {
	output: Output;
	/** Replaces the default JSON text block, eg. to return an image. */
	content?: ContentBlock[];
	widgets?: never;
	changes?: never;
};
export type AgentToolResult<Output> = {
	output: Output;
	/**
	 * Short factual text for the transcript, excluded from model output. Invalid translations fall
	 * back to the label.
	 */
	summary: AdminCopyInput;
	/** Trusted UI data rendered through the agent.widget slot. */
	widgets?: { key: string; version: number; data: Record<string, JsonValue> }[];
	/** Media, documents and requests the call changed, so admin views of them refresh as the agent works. Invalid entries are logged and dropped. */
	changes?: AgentResource[];
	content?: never;
};

/** A checked result with literal strings normalized into admin copy. */
export type ResolvedAgentToolResult<Output> = Omit<
	AgentToolResult<Output>,
	"summary"
> & { summary: ResolvedAdminCopy };

/** Returns the tool's result. Throw a LucidError to fail the call; errors below 500 are shown to the caller. */
export type ToolHandler<Input, Result, Execution> = (args: {
	context: ServiceContext;
	input: Input;
	execution: Execution;
	/** Trusted server helpers. They do not check the caller's permissions or scopes. */
	toolkit: Toolkit;
}) => Result | Promise<Result>;

export type AgentToolHandler<Input, Output> = ToolHandler<
	Input,
	AgentToolResult<Output>,
	AgentToolExecution
>;
export type McpToolHandler<Input, Output> = ToolHandler<
	Input,
	McpToolResult<Output>,
	McpToolExecution
>;

/** Capabilities combined across an agent's tools to describe supported attachments, media and web operations. */
export type AgentToolCapabilities = {
	media?: {
		/** Analyzes attached media of these MIME types, eg. "application/pdf" or "image/*". */
		analyze?: { mimeTypes: readonly string[] };
		/** Reads attached text files of these MIME types. */
		readFile?: { mimeTypes: readonly string[] };
		/** Generates or edits these media types with Lucid AI. */
		generate?: Partial<Record<MediaGenerationType, boolean>>;
	};
	web?: {
		/** Searches the public web. */
		search?: boolean;
		/** Reads public webpages. */
		read?: boolean;
	};
};

export type AgentToolDescriptionProps = {
	mode: RunMode;
	/** The kind of admin screen the person has open, when the agent can use builder tools on it. */
	screen?: AgentScreen["type"];
};

export type AgentToolDescription =
	| string
	| ((props: AgentToolDescriptionProps) => string);

export type AgentToolAvailabilityProps = {
	config: ResolvedLucidConfig;
	/** The Lucid AI features the organization allows this CMS to use. */
	aiAccess: readonly AiAccessFeature[];
	/** The originating screen type, when the run has a screen. */
	screen?: AgentScreen["type"];
	/** The run's mode. Tool lists outside a run, such as the agent catalog, leave it out. */
	mode?: RunMode;
};

export type ToolOptions<
	Key extends string,
	Input extends ToolSchema,
	Output extends ToolSchema,
	Description = string,
> = {
	/**
	 * Tool name sent to models and MCP clients. Keys are unique per agent or across MCP tools. The
	 * `lucid_` prefix is reserved.
	 */
	key: Key;
	/** A plain-language label shown to people, eg. "Save note". Agent tools default to the key with spaces. */
	label?: AdminCopyInput;
	/** Model-facing guidance: what the tool does, when to use it and its constraints. */
	description: Description;
	/** Validates tool input and supplies its JSON Schema to callers. */
	input: Input;
	/** Validates handler output as lossless JSON. */
	output: Output;
};

export type ToolScopeOptions<Input> =
	| {
			/** Checked for each call against its validated input, eg. read access to the requested collection. */
			inputScopes: (props: { input: Input }) => readonly ExternalScope[];
			/**
			 * Declares every scope `inputScopes` can return so clients can request them.
			 * @remarks Required with `inputScopes`.
			 */
			possibleScopes: (props: {
				config: ResolvedLucidConfig;
			}) => readonly ExternalScope[];
	  }
	| { inputScopes?: never; possibleScopes?: never };

export type DefineMcpToolOptions<
	Key extends string,
	Input extends ToolSchema,
	Output extends ToolSchema,
> = ToolOptions<Key, Input, Output> &
	ToolScopeOptions<StandardSchemaV1.InferOutput<Input>> & {
		scopes: readonly ExternalScope[];
		annotations?: McpToolAnnotations;
		handler: McpToolHandler<
			StandardSchemaV1.InferOutput<Input>,
			StandardSchemaV1.InferOutput<Output>
		>;
	};

/** `parallelSafe` only applies to tools that only read. */
type AgentToolReadOptions =
	| {
			/**
			 * Marks the handler as read-only, defaulting to false.
			 * @remarks Writes are checkpointed before execution for recovery.
			 */
			readOnly: true;
			/** Allows independent reads to run concurrently, defaulting to false even for paid or state-dependent reads. */
			parallelSafe?: boolean;
	  }
	| { readOnly?: false; parallelSafe?: never };

/** Options shared by ordinary and interactive agent tools. */
export type AgentToolBaseOptions<
	Key extends string,
	Input extends ToolSchema,
	Output extends ToolSchema,
> = ToolOptions<Key, Input, Output, AgentToolDescription> &
	AgentToolReadOptions & {
		/** Permissions required to offer the tool, with `[]` allowing every user with agent access. */
		permissions: readonly Permission[];
		/** Checked for each call against its validated input, eg. read access to the requested collection. */
		inputPermissions?: (props: {
			input: StandardSchemaV1.InferOutput<Input>;
		}) => readonly Permission[];
		/**
		 * Confirmation policy in tool-defaults mode, as a boolean or validated-input callback, defaulting to false.
		 * @remarks Routines can override it; callbacks can distinguish direct writes from reviewed requests.
		 */
		requiresConfirmation?:
			| boolean
			| ((props: {
					input: StandardSchemaV1.InferOutput<Input>;
					config: ResolvedLucidConfig;
			  }) => boolean);
		/** What this tool lets the agent do, shown to people in the chat. */
		capabilities?: AgentToolCapabilities;
		/** Controls whether the tool is offered, defaulting to always available. */
		available?: (props: AgentToolAvailabilityProps) => boolean;
		/** Describes a call before execution or confirmation, defaulting to the label. */
		describe?: (props: {
			input: StandardSchemaV1.InferOutput<Input>;
		}) => AdminCopyInput;
		/**
		 * Output version saved with each call so the admin can render older results.
		 * @remarks Increment when the output shape changes.
		 */
		outputVersion?: number;
	};

export type DefineAgentToolOptions<
	Key extends string,
	Input extends ToolSchema,
	Output extends ToolSchema,
> = AgentToolBaseOptions<Key, Input, Output> & {
	handler: AgentToolHandler<
		StandardSchemaV1.InferOutput<Input>,
		StandardSchemaV1.InferOutput<Output>
	>;
};

/** Requests a structured response before the tool proceeds. */
export type AgentToolInteraction<Data> = {
	interaction: {
		/** Interaction prompt shown in widgets and input-needed notifications, translated for each viewer. */
		title: AdminCopyInput;
		placement: "inline" | "composer";
		data: Data;
	};
};

/** A checked interaction with its title normalized into admin copy. */
export type ResolvedAgentToolInteraction<Data> = {
	interaction: Omit<AgentToolInteraction<Data>["interaction"], "title"> & {
		title: ResolvedAdminCopy;
	};
};

/** Returned by a skippable interaction's preparation to run the tool without asking. */
export type AgentToolProceed = { proceed: true };

/** Supplies no answer when a skippable interaction is skipped. */
export type AgentToolAnswer<
	Data extends StandardSchemaV1,
	Response extends StandardSchemaV1,
	Skippable extends boolean,
> =
	| {
			data: StandardSchemaV1.InferOutput<Data>;
			response: StandardSchemaV1.InferOutput<Response>;
	  }
	| (Skippable extends true ? { data: undefined; response: undefined } : never);

export type DefineInteractiveAgentToolOptions<
	Key extends string,
	Input extends ToolSchema,
	Output extends ToolSchema,
	Data extends StandardSchemaV1<unknown, Record<string, unknown>>,
	Response extends StandardSchemaV1<unknown, Record<string, unknown>>,
	Skippable extends boolean = false,
> = AgentToolBaseOptions<Key, Input, Output> & {
	interaction: {
		/** Matches an `agent.widget` admin slot. Keys starting with `lucid-` are reserved. */
		key: string;
		/** Bump when the data or response shape changes, so saved interactions stop matching. */
		version: number;
		/** Object or union schema for saved widget data. */
		data: Data;
		/** Derive allowed responses from the saved data, rather than trusting the browser. */
		response: (props: { data: StandardSchemaV1.InferOutput<Data> }) => Response;
		/**
		 * Allows `prepare` to return `{ proceed: true }` and skips interaction when nobody can answer.
		 * @remarks Skipped calls pass undefined data and response to the handler.
		 */
		skippable?: Skippable;
		/** Read-only and safe to retry. Return an interaction to ask the person, or a result to finish without asking. */
		prepare: ToolHandler<
			StandardSchemaV1.InferOutput<Input>,
			| AgentToolInteraction<StandardSchemaV1.InferInput<Data>>
			| AgentToolResult<StandardSchemaV1.InferOutput<Output>>
			| (Skippable extends true ? AgentToolProceed : never),
			AgentToolExecution
		>;
	};
	/** Handles an answer or a skipped interaction, and may ask again before writing anything. */
	handler: (
		args: Parameters<
			AgentToolHandler<
				StandardSchemaV1.InferOutput<Input>,
				StandardSchemaV1.InferOutput<Output>
			>
		>[0] &
			AgentToolAnswer<Data, Response, Skippable>,
	) =>
		| AgentToolResult<StandardSchemaV1.InferOutput<Output>>
		| AgentToolInteraction<StandardSchemaV1.InferInput<Data>>
		| Promise<
				| AgentToolResult<StandardSchemaV1.InferOutput<Output>>
				| AgentToolInteraction<StandardSchemaV1.InferInput<Data>>
		  >;
};

export type AgentToolPreparation =
	| ResolvedAgentToolResult<Record<string, JsonValue>>
	| ResolvedAgentToolInteraction<Record<string, JsonValue>>
	| AgentToolProceed;

export type ToolRunResult<Result> =
	| { type: "success"; data: Result }
	| { type: "invalid-input"; message: string }
	| { type: "failed"; message: string };

export type ToolPreparationResult<Execution, Result, Requirement> =
	| {
			type: "ready";
			data: {
				requirements: readonly Requirement[];
				run: (args: {
					context: ServiceContext;
					execution: Execution;
				}) => Promise<ToolRunResult<Result>>;
			};
	  }
	| { type: "invalid-input"; message: string };

type Definition<
	Key extends string,
	Execution,
	Result,
	Requirement,
	Description = string,
> = {
	readonly type: "tool-definition";
	readonly key: Key;
	readonly description: Description;
	readonly input: ToolSchema;
	readonly output: ToolSchema;
	readonly [toolDefinitionInternal]: {
		/** Set for Lucid's own tools, which alone may use the reserved `lucid_` key prefix and core widgets. */
		readonly core: boolean;
		readonly prepareInput: (
			input: unknown,
		) => Promise<ToolPreparationResult<Execution, Result, Requirement>>;
	};
};

export type McpToolDefinition<Key extends string = string> = Definition<
	Key,
	McpToolExecution,
	McpToolResult<Record<string, JsonValue>>,
	ExternalScope
> & {
	readonly kind: "mcp";
	/** Sent to MCP clients as the tool's `title` only when set; they fall back to the key. */
	readonly label?: ResolvedAdminCopy;
	readonly scopes: readonly ExternalScope[];
	readonly annotations?: McpToolAnnotations;
	readonly possibleScopes?: (props: {
		config: ResolvedLucidConfig;
	}) => readonly ExternalScope[];
};
export type AgentToolDefinition<Key extends string = string> = Definition<
	Key,
	AgentToolInvocation,
	AgentToolPreparation,
	Permission,
	AgentToolDescription
> & {
	readonly kind: "agent";
	readonly label: ResolvedAdminCopy;
	readonly permissions: readonly Permission[];
	readonly readOnly: boolean;
	readonly parallelSafe: boolean;
	/** Default confirmation flag in tool-defaults mode, with callback policies reported as true. */
	readonly requiresConfirmation: boolean;
	readonly capabilities?: AgentToolCapabilities;
	readonly available?: (props: AgentToolAvailabilityProps) => boolean;
	/** Describes a call before it runs. Invalid input, or a tool without `describe`, uses the label. */
	readonly describe: (input: Record<string, unknown>) => ResolvedAdminCopy;
	readonly outputVersion?: number;
	readonly interaction?: {
		readonly key: string;
		readonly version: number;
		/** Runs may proceed without an answer, and runs without a person to answer skip it. */
		readonly skippable: boolean;
	};
	readonly [toolDefinitionInternal]: {
		/** Evaluates confirmation in tool-defaults mode, requiring confirmation for invalid input when the policy is a callback. */
		readonly requiresConfirmation: (props: {
			input: Record<string, unknown>;
			config: ResolvedLucidConfig;
		}) => boolean;
		readonly interaction?: {
			readonly prepareInput: (
				input: unknown,
			) => Promise<
				ToolPreparationResult<
					AgentToolExecution,
					AgentToolPreparation,
					Permission
				>
			>;
			/** Checks a response against the saved data, returning it ready to save. */
			readonly parseResponse: (
				data: unknown,
				response: unknown,
			) => ServiceResponse<Record<string, JsonValue>>;
		};
	};
};

/** One surface's opaque definition of a `defineTool` tool, for `mcp.tools` or an agent's `tools`. */
export type ToolDefinition<Key extends string = string> =
	| AgentToolDefinition<Key>
	| McpToolDefinition<Key>;

/** A tool from `defineTool`, holding one definition per surface it has a block for. */
export type Tool<
	Key extends string = string,
	Surface extends "agent" | "mcp" = "agent" | "mcp",
> = { readonly type: "tool"; readonly key: Key } & ("agent" extends Surface
	? { readonly agent: AgentToolDefinition<Key> }
	: unknown) &
	("mcp" extends Surface ? { readonly mcp: McpToolDefinition<Key> } : unknown);

/** What an agent's `tools` list takes: a `defineTool` tool with an `agent` block, or a tool from a bundle such as `agentTools.read()`. */
export type AgentToolListItem = AgentToolDefinition | Tool<string, "agent">;
/** What `mcp.tools` takes: a `defineTool` tool with an `mcp` block, or a tool from a bundle such as `mcpTools.all()`. */
export type McpToolListItem = McpToolDefinition | Tool<string, "mcp">;
