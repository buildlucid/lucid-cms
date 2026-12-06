import { copy } from "../../../../libs/i18n/index.js";
import {
	type CollectionToolOptions,
	getPermittedCollectionKeys,
} from "../../../../libs/permission/readable-collections.js";
import { defineCoreTool } from "../../../../libs/tools/define-tool.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import commentOnRequest from "../comment/handler.js";
import { outputSchema } from "../comment/schema.js";
import { inputSchema } from "./schema.js";

const key = "lucid_requests_reply";

export const replyToRequestAgentTool = (options: CollectionToolOptions = {}) =>
	defineCoreTool({
		key,
		label: copy("admin:core.tools.lucid_requests_reply.label"),
		description:
			"Reply to a comment on a request, using a comment ID from lucid_requests_get. Replies join its thread and don't block approval. To raise something new, use lucid_requests_comment.",
		input: inputSchema,
		output: outputSchema,
		agent: {
			//* request services only show people the requests they're involved in
			permissions: [],
		},
		handler: async ({ context, input, execution }) => {
			const result = await serviceWrapper(commentOnRequest, {
				transaction: true,
			})(context, {
				requestId: input.requestId,
				body: input.body,
				replyTo: input.commentId,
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
				summary: copy("admin:core.tools.lucid_requests_reply.summary", {
					data: { id: input.requestId },
				}),
			};
		},
	}).agent;
