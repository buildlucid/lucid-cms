import { copy } from "../../../../libs/i18n/index.js";
import { defineCoreTool } from "../../../../libs/tools/define-tool.js";
import { LucidError } from "../../../../utils/errors/index.js";
import updateDeploy from "./handler.js";
import { inputSchema, outputSchema } from "./schema.js";

export const updateDeployAgentTool = () =>
	defineCoreTool({
		key: "lucid_deploys_update",
		label: copy("admin:core.tools.lucid_deploys_update.label"),
		description:
			"Cancel a deploy's run in progress, or the run queued behind it, eg. when the person spots a mistake before it goes live. Only cancel runs the person asked you to.",
		input: inputSchema,
		output: outputSchema,
		agent: {
			permissions: [],
			requiresConfirmation: true,
			available: ({ config }) => config.deploys.length > 0,
			describe: ({ input }) =>
				copy(
					input.action === "cancel-queued"
						? "admin:core.tools.lucid_deploys_update.describe.queued"
						: "admin:core.tools.lucid_deploys_update.describe",
					{ data: { deploy: input.key } },
				),
		},
		//* canceling calls the host first, then saves the result in its own transaction
		handler: async ({ context, input, execution }) => {
			const result = await updateDeploy(context, {
				input,
				actor: execution.actor,
			});
			if (result.error) throw new LucidError(result.error);

			return {
				output: result.data.output,
				summary: copy(
					input.action === "cancel-queued"
						? "admin:core.tools.lucid_deploys_update.summary.queued"
						: "admin:core.tools.lucid_deploys_update.summary",
					{ data: { deploy: input.key } },
				),
			};
		},
	}).agent;
