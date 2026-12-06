import { copy } from "../../../../libs/i18n/index.js";
import { ExternalScopes } from "../../../../libs/permission/external-scopes.js";
import {
	type CollectionToolOptions,
	getPermittedCollectionKeys,
	getScopedCollectionKeys,
} from "../../../../libs/permission/readable-collections.js";
import { defineCoreTool } from "../../../../libs/tools/define-tool.js";
import getMcpActor from "../../../../libs/tools/get-mcp-actor.js";
import { LucidError } from "../../../../utils/errors/index.js";
import getRequest from "./handler.js";
import { inputSchema, outputSchema } from "./schema.js";

export const getRequestMcpTool = (options: CollectionToolOptions = {}) =>
	defineCoreTool({
		key: "lucid_requests_get",
		label: copy("admin:core.tools.lucid_requests_get.label"),
		description:
			"Read a request: its documents and targets, approvals, blockers and comment threads.",
		input: inputSchema,
		output: outputSchema,
		readOnly: true,
		mcp: {
			scopes: [ExternalScopes.RequestsRead],
		},
		handler: async ({ context, input, execution }) => {
			const result = await getRequest(context, {
				input,
				actor: getMcpActor(execution.authority),
				allowedCollectionKeys: getScopedCollectionKeys(
					context.config,
					execution.authority.scopes,
					options.collections,
				),
			});
			if (result.error) throw new LucidError(result.error);
			return result.data;
		},
	}).mcp;

export const getRequestAgentTool = (options: CollectionToolOptions = {}) =>
	defineCoreTool({
		key: "lucid_requests_get",
		label: copy("admin:core.tools.lucid_requests_get.label"),
		description:
			"Read a request: its documents and targets, approvals, blockers, comment threads and what you can do. To review a proposal, read it with lucid_documents_get and version request:ID, and compare it with the target version. To request changes, comment with lucid_requests_comment. Change your own comments, marked byYou, with lucid_requests_update_comment.",
		input: inputSchema,
		output: outputSchema,
		readOnly: true,
		agent: {
			//* request services only show people the requests they're involved in
			permissions: [],
			parallelSafe: true,
		},
		handler: async ({ context, input, execution }) => {
			const result = await getRequest(context, {
				input,
				actor: execution.actor,
				allowedCollectionKeys: getPermittedCollectionKeys(
					context.config,
					execution.authority,
					options.collections,
				),
				agentKey: execution.run.agentKey,
			});
			if (result.error) throw new LucidError(result.error);

			return {
				output: result.data.output,
				summary: copy("admin:core.tools.lucid_requests_get.summary", {
					data: { id: input.requestId },
				}),
			};
		},
	}).agent;
