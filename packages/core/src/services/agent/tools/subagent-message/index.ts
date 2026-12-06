import { copy } from "../../../../libs/i18n/index.js";
import { defineCoreTool } from "../../../../libs/tools/define-tool.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import { subagentWaitToolKey } from "../subagent-wait/constants.js";
import { subagentMessageToolKey } from "./constants.js";
import handler from "./handler.js";
import { inputSchema, outputSchema } from "./schema.js";

/** Redirects a working sub-agent, or follows up with one that has finished. */
export const subagentMessageAgentTool = () =>
	defineCoreTool({
		key: subagentMessageToolKey,
		label: copy("admin:core.tools.lucid_subagents_message.label"),
		description: `Send a message to one of your sub-agents. While it works, the message redirects it before its next step. Once it has finished, the message starts a follow-up in its chat, which keeps what it did before. Then use ${subagentWaitToolKey} for its reply.`,
		input: inputSchema,
		output: outputSchema,
		agent: {
			permissions: [],
			available: ({ mode }) => mode !== "subagent",
		},
		handler: async ({ context, input, execution }) => {
			const result = await serviceWrapper(handler, { transaction: true })(
				context,
				{
					input,
					execution,
				},
			);
			if (result.error) throw new LucidError(result.error);
			return result.data;
		},
	}).agent;
