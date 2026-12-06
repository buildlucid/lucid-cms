import { copy } from "../../../../libs/i18n/index.js";
import { Permissions } from "../../../../libs/permission/definitions.js";
import { defineCoreTool } from "../../../../libs/tools/define-tool.js";
import { LucidError } from "../../../../utils/errors/index.js";
import getEmail from "./handler.js";
import { inputSchema, outputSchema } from "./schema.js";

export const getEmailAgentTool = () =>
	defineCoreTool({
		key: "lucid_emails_get",
		label: copy("admin:core.tools.lucid_emails_get.label"),
		description:
			"Read one email: its recipients, template data, attachments and latest delivery attempts with any error messages. Set includeHtml to see the rendered email. Protected data such as reset links is redacted.",
		input: inputSchema,
		output: outputSchema,
		readOnly: true,
		agent: {
			permissions: [Permissions.EmailsRead],
			parallelSafe: true,
		},
		handler: async ({ context, input, execution }) => {
			const result = await getEmail(context, {
				input,
				actor: execution.actor,
			});
			if (result.error) throw new LucidError(result.error);

			return {
				output: result.data.output,
				summary: copy("admin:core.tools.lucid_emails_get.summary", {
					data: { id: input.emailId },
				}),
			};
		},
	}).agent;
