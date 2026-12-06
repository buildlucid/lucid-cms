import { copy } from "../../../../libs/i18n/index.js";
import {
	type CollectionToolOptions,
	getPermittedCollectionKeys,
} from "../../../../libs/permission/readable-collections.js";
import { defineCoreTool } from "../../../../libs/tools/define-tool.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import completeRequest from "./handler.js";
import { inputSchema, outputSchema } from "./schema.js";

const key = "lucid_requests_complete";

export const completeRequestAgentTool = (options: CollectionToolOptions = {}) =>
	defineCoreTool({
		key,
		label: copy("admin:core.tools.lucid_requests_complete.label"),
		description: ({ mode }) =>
			mode === "routine"
				? "Complete an approved request now, creating, updating, publishing, unpublishing or deleting its documents. Changes go live, so only complete requests your instructions call for. To complete one later, use lucid_requests_schedule."
				: "Complete an approved request now, creating, updating, publishing, unpublishing or deleting its documents. Changes go live, so only complete requests the person asked you to. To complete one later, use lucid_requests_schedule.",
		input: inputSchema,
		output: outputSchema,
		agent: {
			//* request services only show people the requests they're involved in
			permissions: [],
			requiresConfirmation: true,
		},
		handler: async ({ context, input, execution }) => {
			const result = await serviceWrapper(completeRequest, {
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
				summary: copy("admin:core.tools.lucid_requests_complete.summary", {
					data: { id: input.requestId },
				}),
			};
		},
	}).agent;
