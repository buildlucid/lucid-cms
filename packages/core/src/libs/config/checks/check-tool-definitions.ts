import { z } from "zod";
import constants from "../../../constants/constants.js";
import type { ResolvedLucidConfig } from "../../../types/config.js";
import isPlainObject from "../../../utils/helpers/is-plain-object.js";
import { runnerToolKeys } from "../../agent/runner-tools.js";
import { getExternalCapability } from "../../permission/capabilities.js";
import { getValidPermissions } from "../../permission/registry.js";
import isStandardSchemaWithJson from "../../standard-schema/is-standard-schema-with-json.js";
import jsonSchemaRoot from "../../standard-schema/json-schema-root.js";
import toJsonSchema from "../../standard-schema/to-json-schema.js";
import { coreToolWidgets, isToolDefinition } from "../../tools/registry.js";
import { toolDefinitionInternal } from "../../tools/tool-definition-internal.js";
import type {
	AgentToolCapabilities,
	ToolDefinition,
} from "../../tools/types.js";

const mimeCapabilitySchema = z
	.object({
		mimeTypes: z.array(z.string().regex(/^[a-z]+\/(\*|[a-z0-9.+-]+)$/)).min(1),
	})
	.strict();
const agentToolCapabilitiesSchema = z
	.object({
		media: z
			.object({
				analyze: mimeCapabilitySchema.optional(),
				readFile: mimeCapabilitySchema.optional(),
				generate: z
					.object({
						image: z.boolean().optional(),
						audio: z.boolean().optional(),
					})
					.strict()
					.optional(),
			})
			.strict()
			.optional(),
		web: z
			.object({ search: z.boolean().optional(), read: z.boolean().optional() })
			.strict()
			.optional(),
	})
	.strict()
	.optional() satisfies z.ZodType<AgentToolCapabilities | undefined>;

/** Checks a tool's key, schemas and access requirements. */
const checkTool = (
	config: ResolvedLucidConfig,
	tool: ToolDefinition,
	permissions: ReadonlySet<string>,
) => {
	if (tool.key.length > 128 || !/^[a-z][a-z0-9._-]*$/.test(tool.key)) {
		throw new Error(`Invalid tool key "${tool.key}".`);
	}
	//* core tools are known by how core defined them, so sharing a core tool's key isn't enough
	const core = tool[toolDefinitionInternal].core;
	if (!core && tool.key.startsWith(constants.agent.reservedToolPrefix)) {
		throw new Error(
			`Tool key "${tool.key}" is reserved. Keys starting with "${constants.agent.reservedToolPrefix}" are for Lucid's own tools.`,
		);
	}
	const descriptions =
		typeof tool.description === "function"
			? [
					tool.description({ mode: "chat" }),
					tool.description({ mode: "routine" }),
				]
			: [tool.description];
	if (
		descriptions.some(
			(description) => typeof description !== "string" || !description.trim(),
		)
	) {
		throw new Error(`Tool "${tool.key}" needs a description.`);
	}

	if (tool.kind === "mcp") {
		for (const scope of [
			...tool.scopes,
			...(tool.possibleScopes?.({ config }) ?? []),
		]) {
			if (!getExternalCapability(config, scope)) {
				throw new Error(`Tool "${tool.key}" uses unknown scope "${scope}".`);
			}
		}
	} else {
		if (
			tool.key.length > 64 ||
			!/^[a-z][a-z0-9_-]*$/.test(tool.key) ||
			descriptions.some((description) => description.length > 2000)
		) {
			throw new Error(
				`Agent tool "${tool.key}" needs a provider-compatible key (up to 64 characters) and description (up to 2000 characters).`,
			);
		}

		if (runnerToolKeys.has(tool.key)) {
			throw new Error(
				`Agent tool key "${tool.key}" is reserved for a tool the agent runner handles itself.`,
			);
		}

		if (
			tool.interaction &&
			(!tool.interaction.key ||
				(tool.interaction.key.startsWith(
					constants.agent.widgets.reservedPrefix,
				) &&
					!(
						core &&
						coreToolWidgets.get(tool.key)?.includes(tool.interaction.key)
					)) ||
				!Number.isInteger(tool.interaction.version) ||
				tool.interaction.version < 1)
		) {
			throw new Error(
				`Agent tool "${tool.key}" needs an interaction key that does not start with "${constants.agent.widgets.reservedPrefix}" and a positive whole-number version.`,
			);
		}

		const capabilities = agentToolCapabilitiesSchema.safeParse(
			tool.capabilities,
		);
		if (!capabilities.success) {
			throw new Error(
				`Agent tool "${tool.key}" has invalid capabilities: ${z.prettifyError(capabilities.error)}`,
			);
		}

		for (const permission of tool.permissions) {
			if (!permissions.has(permission)) {
				throw new Error(
					`Tool "${tool.key}" uses unknown permission "${permission}".`,
				);
			}
		}
	}

	for (const [part, schema] of [
		["input", tool.input],
		["output", tool.output],
	] as const) {
		if (!isStandardSchemaWithJson(schema)) {
			throw new Error(
				`Tool "${tool.key}" needs an ${part} schema with Standard JSON Schema support, such as one from Zod 4.2+ or ArkType. Wrap Valibot schemas with toStandardJsonSchema().`,
			);
		}

		let jsonSchema: Record<string, unknown>;
		try {
			jsonSchema = toJsonSchema(schema, part);
		} catch (error) {
			throw new Error(`Tool "${tool.key}" has an unsupported ${part} schema.`, {
				cause: error,
			});
		}
		//* Named schemas can put the object in `$defs` behind a root `$ref`
		const root = jsonSchemaRoot(jsonSchema);
		if (!isPlainObject(root) || root.type !== "object") {
			throw new Error(
				`Tool "${tool.key}" needs an object ${part} schema, such as z.object().`,
			);
		}
	}
};

/** Checks that a placement only holds tools of its kind, with unique keys. */
const checkPlacement = (
	label: string,
	kind: ToolDefinition["kind"],
	tools: readonly unknown[],
) => {
	const keys = new Set<string>();

	for (const tool of tools) {
		if (!isToolDefinition(tool) || tool.kind !== kind) {
			throw new Error(
				`${label} tools must be created with defineTool and have ${kind === "mcp" ? "an `mcp`" : "an `agent`"} block.`,
			);
		}

		if (keys.has(tool.key)) {
			throw new Error(`${label} registers tool "${tool.key}" more than once.`);
		}

		keys.add(tool.key);
	}
};

/** Checks MCP and agent tools at config time. A tool shared by several agents is checked once. */
const checkToolDefinitions = (config: ResolvedLucidConfig) => {
	const permissions = new Set(getValidPermissions(config));
	const checked = new Set<ToolDefinition>();

	const mcpTools = config.mcp.tools;
	checkPlacement("MCP", "mcp", mcpTools);
	for (const tool of mcpTools) checked.add(tool);

	for (const agent of config.ai.agents) {
		const label = `Agent "${agent.key}"`;
		const tools = agent.tools;
		checkPlacement(label, "agent", tools);

		for (const tool of tools) checked.add(tool);
	}

	for (const tool of checked) checkTool(config, tool, permissions);
};

export default checkToolDefinitions;
