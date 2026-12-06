import constants from "../../constants/constants.js";
import type { ResolvedLucidConfig } from "../../types/config.js";
import { toolDefinitionInternal } from "./tool-definition-internal.js";
import type { McpToolDefinition, ToolDefinition } from "./types.js";

/** Reserved widgets keyed by the core tool that can show them. */
export const coreToolWidgets: ReadonlyMap<string, readonly string[]> = new Map(
	Object.entries(constants.agent.widgets.tools),
);

export const isToolDefinition = (value: unknown): value is ToolDefinition =>
	typeof value === "object" &&
	value !== null &&
	"type" in value &&
	value.type === "tool-definition" &&
	toolDefinitionInternal in value;

const registries = new WeakMap<
	ResolvedLucidConfig,
	ReadonlyMap<string, McpToolDefinition>
>();

/** Returns the MCP tools, in key order. */
export const getMcpToolRegistry = (
	config: ResolvedLucidConfig,
): ReadonlyMap<string, McpToolDefinition> => {
	const existing = registries.get(config);
	if (existing) return existing;

	const registry = new Map(
		config.mcp.tools
			.toSorted((a, b) => a.key.localeCompare(b.key))
			.map((definition) => [definition.key, definition]),
	);
	registries.set(config, registry);

	return registry;
};
