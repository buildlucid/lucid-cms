import { copy } from "../../../../libs/i18n/index.js";
import { defineCoreTool } from "../../../../libs/tools/define-tool.js";
import { LucidError } from "../../../../utils/errors/index.js";
import { subagentStartToolKey } from "../subagent-start/constants.js";
import { subagentListToolKey } from "./constants.js";
import handler from "./handler.js";
import { inputSchema, outputSchema } from "./schema.js";

/** Lists the agents this agent can start as sub-agents, and their models. */
export const subagentListAgentTool = (options: {
	agents?: readonly string[];
}) =>
	defineCoreTool({
		key: subagentListToolKey,
		label: copy("admin:core.tools.lucid_subagents_list.label"),
		description: `List the agents you can start as sub-agents, with what each is for and the models and reasoning efforts it can use. Check it before ${subagentStartToolKey} when choosing an agent or a model.`,
		input: inputSchema,
		output: outputSchema,
		readOnly: true,
		agent: {
			permissions: [],
			parallelSafe: true,
			available: ({ mode }) => mode !== "subagent",
		},
		handler: async ({ context, execution }) => {
			const result = await handler(context, {
				execution,
				agents: options.agents,
			});
			if (result.error) throw new LucidError(result.error);
			return result.data;
		},
	}).agent;
