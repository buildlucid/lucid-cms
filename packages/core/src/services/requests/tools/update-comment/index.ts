import { copy } from "../../../../libs/i18n/index.js";
import {
	type CollectionToolOptions,
	getPermittedCollectionKeys,
} from "../../../../libs/permission/readable-collections.js";
import { defineCoreTool } from "../../../../libs/tools/define-tool.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import updateRequestComment from "./handler.js";
import { inputSchema, outputSchema } from "./schema.js";

const key = "lucid_requests_update_comment";

export const updateRequestCommentAgentTool = (
	options: CollectionToolOptions = {},
) =>
	defineCoreTool({
		key,
		label: copy("admin:core.tools.lucid_requests_update_comment.label"),
		description:
			"Resolve, close, reopen, edit or remove a comment you wrote on a request. Comments by people and other agents can't be changed: answer them with lucid_requests_reply instead.",
		input: inputSchema,
		output: outputSchema,
		agent: {
			//* request services only show people the requests they're involved in
			permissions: [],
		},
		handler: async ({ context, input, execution }) => {
			const result = await serviceWrapper(updateRequestComment, {
				transaction: true,
			})(context, {
				input,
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
				summary: copy(
					`admin:core.tools.lucid_requests_update_comment.summary.${input.action.type}`,
					{ data: { id: input.requestId } },
				),
			};
		},
	}).agent;
