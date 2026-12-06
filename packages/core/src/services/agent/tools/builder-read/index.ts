import constants from "../../../../constants/constants.js";
import {
	agentScreenCallSchema,
	agentScreenResponseSchema,
} from "../../../../libs/agent/screen.js";
import { copy } from "../../../../libs/i18n/index.js";
import { defineCoreTool } from "../../../../libs/tools/define-tool.js";
import { LucidError } from "../../../../utils/errors/index.js";
import resolveBuilderScreen from "../../helpers/builder/resolve-builder-screen.js";
import screenCall from "../../helpers/builder/screen-call.js";
import { builderReadToolKey } from "./constants.js";
import handler from "./handler.js";
import { inputSchema, outputSchema } from "./schema.js";

const label = copy("admin:core.tools.lucid_builder_read.label");

/** Reads the open builder's content, including unsaved changes. */
export const builderReadAgentTool = () =>
	defineCoreTool({
		key: builderReadToolKey,
		label,
		description:
			"Read the document the person has open in the document builder, as they see it, including changes they haven't saved. Returns fields and bricks in the shape lucid_documents_get returns, with the refs lucid_builder_update needs, and any validation errors.",
		input: inputSchema,
		output: outputSchema,
		readOnly: true,
		agent: {
			//* collection read access is checked against the open screen when the call runs
			permissions: [],
			available: ({ screen }) => screen === "document",
			interaction: {
				key: constants.agent.widgets.screen,
				version: 1,
				data: agentScreenCallSchema,
				response: () => agentScreenResponseSchema,
				prepare: async ({ context, execution }) => {
					const resolved = resolveBuilderScreen(context, execution);
					if (resolved.error) throw new LucidError(resolved.error);

					return screenCall({
						title: label,
						call: { action: "read", screen: resolved.data.screen },
					});
				},
			},
		},
		handler: async ({ context, input, execution, response }) => {
			const result = await handler(context, { input, execution, response });
			if (result.error) throw new LucidError(result.error);
			return result.data;
		},
	}).agent;
