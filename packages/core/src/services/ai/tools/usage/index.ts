import { copy } from "../../../../libs/i18n/index.js";
import { Permissions } from "../../../../libs/permission/definitions.js";
import { defineCoreTool } from "../../../../libs/tools/define-tool.js";
import { LucidError } from "../../../../utils/errors/index.js";
import getUsage from "./handler.js";
import { inputSchema, outputSchema } from "./schema.js";

/** Lets an agent read Lucid AI usage and credits. */
export const getAiUsageAgentTool = () =>
	defineCoreTool({
		key: "lucid_ai_usage_get",
		label: copy("admin:core.tools.lucid_ai_usage_get.label"),
		description:
			"Read AI usage: the credits left on the connection, recent chats and generations with the credits and tokens they used, and daily totals over a date range. Use it to answer how much AI is being used, by whom, and whether credits are running low.",
		input: inputSchema,
		output: outputSchema,
		readOnly: true,
		agent: {
			permissions: [Permissions.SettingsRead],
		},
		handler: async ({ context, input, execution }) => {
			const { principal } = execution.authority;
			const result = await getUsage(context, {
				input,
				viewerId: principal.type === "user" ? principal.userId : null,
			});
			if (result.error) throw new LucidError(result.error);

			return {
				output: result.data.output,
				summary: copy("admin:core.tools.lucid_ai_usage_get.summary"),
			};
		},
	}).agent;
