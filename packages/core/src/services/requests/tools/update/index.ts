import { copy } from "../../../../libs/i18n/index.js";
import {
	type CollectionToolOptions,
	getPermittedCollectionKeys,
} from "../../../../libs/permission/readable-collections.js";
import { defineCoreTool } from "../../../../libs/tools/define-tool.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import updateRequest from "./handler.js";
import { inputSchema, outputSchema } from "./schema.js";

const key = "lucid_requests_update";

export const updateRequestAgentTool = (options: CollectionToolOptions = {}) =>
	defineCoreTool({
		key,
		label: copy("admin:core.tools.lucid_requests_update.label"),
		description:
			"Change a request: its title, description or reviewers, its documents and their targets, or close or reopen it. List only the changes to make. Read it with lucid_requests_get first. To change a proposal's content, use lucid_documents_update with requestId.",
		input: inputSchema,
		output: outputSchema,
		agent: {
			//* request services only show people the requests they're involved in
			permissions: [],
		},
		handler: async ({ context, input, execution }) => {
			const result = await serviceWrapper(updateRequest, {
				transaction: true,
			})(context, {
				...input,
				actor: execution.actor,
				allowedCollectionKeys: getPermittedCollectionKeys(
					context.config,
					execution.authority,
					options.collections,
				),
				conversationId: execution.run.conversationId,
				toolKey: key,
			});
			if (result.error) throw new LucidError(result.error);

			return {
				output: result.data.output,
				changes: [{ type: "request", requestId: input.requestId }],
				summary: copy("admin:core.tools.lucid_requests_update.summary", {
					data: { id: input.requestId },
				}),
			};
		},
	}).agent;
