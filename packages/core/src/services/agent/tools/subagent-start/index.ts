import { copy } from "../../../../libs/i18n/index.js";
import { defineCoreTool } from "../../../../libs/tools/define-tool.js";
import { LucidError } from "../../../../utils/errors/index.js";
import dedent from "../../../../utils/helpers/dedent.js";
import { subagentListToolKey } from "../subagent-list/constants.js";
import { subagentMessageToolKey } from "../subagent-message/constants.js";
import { subagentWaitToolKey } from "../subagent-wait/constants.js";
import { subagentStartToolKey } from "./constants.js";
import handler from "./handler.js";
import { inputSchema, outputSchema } from "./schema.js";

/** Starts another agent as a sub-agent working on a task in its own chat. */
export const subagentStartAgentTool = (options: {
	agents?: readonly string[];
}) =>
	defineCoreTool({
		key: subagentStartToolKey,
		label: copy("admin:core.tools.lucid_subagents_start.label"),
		description: dedent(`
			Start another agent as a sub-agent, working on a task in its own chat while you carry on. Use sub-agents for independent work that can run in parallel, or that suits another agent's tools, and split large jobs between several.
			The sub-agent can't see this chat or ask the person questions, so give it everything it needs in the task. It acts for the same person, with the same permissions.
			Use ${subagentListToolKey} to choose an agent and model, ${subagentWaitToolKey} to wait for results, and ${subagentMessageToolKey} to redirect or follow up. If you end your reply while sub-agents are still working, you wait for them and carry on with their results.
		`),
		input: inputSchema,
		output: outputSchema,
		agent: {
			outputVersion: 1,
			permissions: [],
			available: ({ mode }) => mode !== "subagent",
			describe: ({ input }) =>
				copy("admin:core.tools.lucid_subagents_start.describe", {
					data: { agent: input.agentKey },
				}),
		},
		handler: async ({ context, input, execution }) => {
			const result = await handler(context, {
				input,
				execution,
				agents: options.agents,
			});
			if (result.error) throw new LucidError(result.error);
			return result.data;
		},
	}).agent;
