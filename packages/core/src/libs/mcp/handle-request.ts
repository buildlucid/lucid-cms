import {
	DEFAULT_MAX_REQUEST_BODY_SIZE,
	readRequestBody,
} from "@modelcontextprotocol/server";
import z from "zod";
import { LucidError } from "../../utils/errors/index.js";
import type { ServiceContext } from "../../utils/services/types.js";
import { copy } from "../i18n/index.js";
import {
	type ExternalScope,
	ExternalScopes,
} from "../permission/external-scopes.js";
import { getMcpToolRegistry } from "../tools/registry.js";
import { toolDefinitionInternal } from "../tools/tool-definition-internal.js";
import type { McpToolAuthority } from "../tools/types.js";
import { createHandler } from "./create-handler.js";

const toolCallSchema = z.object({
	method: z.literal("tools/call"),
	params: z.object({
		name: z.string(),
		arguments: z.unknown().optional(),
	}),
});

/** Bounds the HTTP body, checks tool scopes and delegates MCP to the SDK. */
export const handleMcpRequest = async (args: {
	request: Request;
	context: ServiceContext;
	authority: McpToolAuthority;
	requireScopes: (scopes: readonly ExternalScope[]) => void;
}): Promise<Response> => {
	const { request, context, authority, requireScopes } = args;
	let parsedBody: unknown;

	if (request.method === "POST") {
		const body = await readRequestBody(
			request.clone(),
			DEFAULT_MAX_REQUEST_BODY_SIZE,
		);
		if (body.tooLarge) {
			throw new LucidError({
				status: 413,
				message: copy("server:core.mcp.request.too.large"),
			});
		}

		try {
			parsedBody = JSON.parse(body.text);
		} catch {
			//* Leave invalid JSON to the SDK's protocol error handling.
		}

		const toolCall = toolCallSchema.safeParse(parsedBody);
		if (
			toolCall.success &&
			(!request.headers.get("Mcp-Method") ||
				request.headers.get("Mcp-Method") === toolCall.data.method) &&
			(!request.headers.get("Mcp-Name") ||
				request.headers.get("Mcp-Name") === toolCall.data.params.name)
		) {
			const tool = getMcpToolRegistry(context.config).get(
				toolCall.data.params.name,
			);

			if (tool) {
				//* Parses the raw arguments here only to challenge for input-dependent scopes.
				const preparation = await tool[toolDefinitionInternal].prepareInput(
					toolCall.data.params.arguments ?? {},
				);
				const requiredScopes = [
					...tool.scopes,
					...(preparation.type === "ready"
						? preparation.data.requirements
						: []),
				];
				if (requiredScopes.length > 0) {
					requireScopes([ExternalScopes.McpAccess, ...requiredScopes]);
				}
			}
		}
	}

	return createHandler({ context, authority }).fetch(request, {
		parsedBody,
	});
};
