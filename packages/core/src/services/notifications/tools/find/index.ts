import { copy } from "../../../../libs/i18n/index.js";
import { defineCoreTool } from "../../../../libs/tools/define-tool.js";
import { LucidError } from "../../../../utils/errors/index.js";
import findNotifications from "./handler.js";
import { inputSchema, outputSchema } from "./schema.js";

export const findNotificationsAgentTool = () =>
	defineCoreTool({
		key: "lucid_notifications_find",
		label: copy("admin:core.tools.lucid_notifications_find.label"),
		description:
			"Find notifications sent to the person you act for, eg. to-dos, mentions, request updates and failures. Use it to see what needs their attention.",
		input: inputSchema,
		output: outputSchema,
		readOnly: true,
		agent: {
			permissions: [],
			parallelSafe: true,
		},
		handler: async ({ context, input, execution }) => {
			const result = await findNotifications(context, {
				input,
				actor: execution.actor,
			});
			if (result.error) throw new LucidError(result.error);

			const count = result.data.output.pagination.count;
			return {
				output: result.data.output,
				summary: copy(
					count === 1
						? "admin:core.tools.lucid_notifications_find.summary.one"
						: "admin:core.tools.lucid_notifications_find.summary",
					{ data: { count } },
				),
			};
		},
	}).agent;
