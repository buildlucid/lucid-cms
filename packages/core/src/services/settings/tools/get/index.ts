import { copy } from "../../../../libs/i18n/index.js";
import { Permissions } from "../../../../libs/permission/definitions.js";
import { defineCoreTool } from "../../../../libs/tools/define-tool.js";
import { LucidError } from "../../../../utils/errors/index.js";
import getSettings from "./handler.js";
import { inputSchema, outputSchema } from "./schema.js";

export const getSettingsAgentTool = () =>
	defineCoreTool({
		key: "lucid_settings_get",
		label: copy("admin:core.tools.lucid_settings_get.label"),
		description:
			"Read how this CMS is set up: the runtime, database, queue, KV, email and media adapters, media storage used and remaining, whether emails are simulated, the email templates, the AI features and agents that are on, the MCP tools served, and the website's URL.",
		input: inputSchema,
		output: outputSchema,
		readOnly: true,
		agent: {
			permissions: [Permissions.SettingsRead],
			parallelSafe: true,
		},
		handler: async ({ context, input, execution }) => {
			const result = await getSettings(context, {
				input,
				actor: execution.actor,
			});
			if (result.error) throw new LucidError(result.error);

			return {
				output: result.data.output,
				summary: copy("admin:core.tools.lucid_settings_get.summary"),
			};
		},
	}).agent;
