import constants from "../../../../constants/constants.js";
import { copy } from "../../../../libs/i18n/index.js";
import { Permissions } from "../../../../libs/permission/definitions.js";
import { defineCoreTool } from "../../../../libs/tools/define-tool.js";
import { LucidError } from "../../../../utils/errors/index.js";
import selectMedia from "./handler.js";
import prepareSelectMedia from "./prepare.js";
import {
	dataSchema,
	inputSchema,
	outputSchema,
	responseSchema,
} from "./schema.js";

const key = "lucid_media_select";

export const selectMediaAgentTool = () =>
	defineCoreTool({
		key,
		label: copy("admin:core.tools.lucid_media_select.label"),
		description:
			"Ask the person to pick media from the library or upload new files, and pause until they choose. Use it when the person should decide which media to use, eg. a hero image. The picked media is linked to this chat.",
		input: inputSchema,
		output: outputSchema,
		readOnly: true,
		agent: {
			permissions: [Permissions.MediaRead],
			interaction: {
				key: constants.agent.widgets.mediaSelect,
				version: 1,
				data: dataSchema,
				response: ({ data }) => responseSchema(data),
				prepare: async ({ context, input, execution }) => {
					const result = await prepareSelectMedia(context, {
						input,
						execution,
					});
					if (result.error) throw new LucidError(result.error);
					return result.data;
				},
			},
		},
		handler: async ({ context, input, execution, data, response }) => {
			const result = await selectMedia(context, {
				input,
				data,
				response,
				authority: execution.authority,
				conversationId: execution.run.conversationId,
				toolKey: key,
			});
			if (result.error) throw new LucidError(result.error);

			const count = result.data.output.data.length;
			return {
				...result.data,
				summary: copy(
					count === 1
						? "admin:core.tools.lucid_media_select.summary.one"
						: "admin:core.tools.lucid_media_select.summary",
					{ data: { count } },
				),
			};
		},
	}).agent;
