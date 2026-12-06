import type { z } from "zod";
import prepareToolInput, { checkToolResult } from "./prepare-input.js";
import {
	toolDefinitionBase,
	toolDefinitionInternal,
} from "./tool-definition-internal.js";
import type { DefineMcpToolOptions, McpToolDefinition } from "./types.js";

/**
 * Defines a tool registered in `mcp.tools`. Check caller scopes before returning scoped data. Only
 * core tools may use the `lucid_` prefix.
 */
const defineMcpTool = <
	const Key extends string,
	Input extends z.ZodObject,
	Output extends z.ZodObject,
>(
	options: DefineMcpToolOptions<Key, Input, Output>,
	core = false,
): McpToolDefinition<Key> => {
	const checkResult = checkToolResult({ ...options, core });

	return {
		...toolDefinitionBase(options),
		kind: "mcp",
		scopes: options.scopes,
		annotations: options.annotations,
		possibleScopes: options.possibleScopes,
		[toolDefinitionInternal]: {
			core,
			prepareInput: (input) =>
				prepareToolInput(
					{ ...options, requirements: options.inputScopes, checkResult },
					input,
				),
		},
	};
};

export default defineMcpTool;
