import { copy } from "../../../../libs/i18n/index.js";
import {
	type CollectionToolOptions,
	getPermittedCollectionKeys,
} from "../../../../libs/permission/readable-collections.js";
import { defineCoreTool } from "../../../../libs/tools/define-tool.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import commentOnRequest from "./handler.js";
import { inputSchema, outputSchema } from "./schema.js";

const key = "lucid_requests_comment";

export const commentOnRequestAgentTool = (
	options: CollectionToolOptions = {},
) =>
	defineCoreTool({
		key,
		label: copy("admin:core.tools.lucid_requests_comment.label"),
		description:
			"Post a new comment on a request. Comments are how to ask for changes: each dismisses approvals and blocks approval until it is resolved or closed. People taking part are notified. To answer an existing comment, use lucid_requests_reply.",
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
				summary: copy("admin:core.tools.lucid_requests_comment.summary", {
					data: { id: input.requestId },
				}),
			};
		},
	}).agent;
