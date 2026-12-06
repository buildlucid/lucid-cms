import { copy } from "../../../../libs/i18n/index.js";
import {
	type CollectionToolOptions,
	getPermittedCollectionKeys,
} from "../../../../libs/permission/readable-collections.js";
import { defineCoreTool } from "../../../../libs/tools/define-tool.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import scheduleRequest from "./handler.js";
import { inputSchema, outputSchema } from "./schema.js";

const key = "lucid_requests_schedule";

export const scheduleRequestAgentTool = (options: CollectionToolOptions = {}) =>
	defineCoreTool({
		key,
		label: copy("admin:core.tools.lucid_requests_schedule.label"),
		description:
			"Schedule when a request completes once it is approved, or pass at as null to remove the schedule. Changes go live at that time, so only schedule requests the person asked you to.",
		input: inputSchema,
		output: outputSchema,
		agent: {
			//* request services only show people the requests they're involved in
			permissions: [],
			requiresConfirmation: true,
		},
		handler: async ({ context, input, execution }) => {
			const result = await serviceWrapper(scheduleRequest, {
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
				summary: copy(
					input.at === null
						? "admin:core.tools.lucid_requests_schedule.summary.removed"
						: "admin:core.tools.lucid_requests_schedule.summary",
					{ data: { id: input.requestId } },
				),
			};
		},
	}).agent;
