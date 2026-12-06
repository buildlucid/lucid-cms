import constants from "../../../../constants/constants.js";
import {
	agentScreenCallSchema,
	agentScreenResponseSchema,
} from "../../../../libs/agent/screen.js";
import { defineCoreTool } from "../../../../libs/tools/define-tool.js";
import { LucidError } from "../../../../utils/errors/index.js";
import resolveBuilderScreen from "../../helpers/builder/resolve-builder-screen.js";
import screenCall from "../../helpers/builder/screen-call.js";
import { builderUpdateLabel, builderUpdateToolKey } from "./constants.js";
import handler from "./handler.js";
import { inputSchema, outputSchema } from "./schema.js";

/** Applies changed content to the open builder as unsaved edits. */
export const builderUpdateAgentTool = () =>
	defineCoreTool({
		key: builderUpdateToolKey,
		label: builderUpdateLabel,
		description:
			"Change the document the person has open in the document builder, sending only what changes, in the shape lucid_documents_update takes. Read it with lucid_builder_read first and reuse its refs. Before writing new copy, check lucid_collections_describe for the collection's writing instructions. Changes show in the builder as unsaved edits for them to review and save, so nothing is saved for them. Returns any validation errors the changed content has, so fix those before finishing. It is refused when they edited the same fields or bricks while it applied, so read it again and retry.",
		input: inputSchema,
		output: outputSchema,
		//* Record unsaved edits as writes; users review them before saving, so confirmation is optional by default.
		readOnly: false,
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
						title: builderUpdateLabel,
						call: { action: "read", screen: resolved.data.screen },
					});
				},
			},
		},
		handler: async ({ context, input, execution, data, response }) => {
			const result = await handler(context, {
				input,
				execution,
				call: data,
				response,
			});
			if (result.error) throw new LucidError(result.error);
			return result.data;
		},
	}).agent;
