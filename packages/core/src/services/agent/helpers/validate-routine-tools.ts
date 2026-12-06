import { getAvailableTools } from "../../../libs/agent/capabilities.js";
import type { RoutineToolSettings } from "../../../libs/agent/types.js";
import { copy } from "../../../libs/i18n/index.js";
import type { ServiceFn } from "../../../utils/services/types.js";
import getAiAccess from "../../connection/get-ai-access.js";
import checkAgentAccess from "./check-agent-access.js";

/** Checks a routine's tool settings only name tools the agent offers the person. */
const validateRoutineTools: ServiceFn<
	[{ agentKey: string; userId: number; tools: Readonly<RoutineToolSettings> }],
	undefined
> = async (context, input) => {
	const keys = Object.keys(input.tools);
	if (!keys.length) return { error: undefined, data: undefined };

	const access = await checkAgentAccess(context, {
		agentKey: input.agentKey,
		userId: input.userId,
		action: "manage-own-routines",
	});
	if (access.error) return access;
	const aiAccess = await getAiAccess(context, {});
	if (aiAccess.error) return aiAccess;

	const tools = getAvailableTools(access.data.agent, access.data.authority, {
		config: context.config,
		aiAccess: aiAccess.data,
		mode: "routine",
	});
	if (keys.some((key) => !tools.some((tool) => tool.key === key))) {
		return {
			data: undefined,
			error: {
				type: "basic",
				status: 400,
				message: copy("server:agent.routine.tools.invalid"),
			},
		};
	}

	return { error: undefined, data: undefined };
};

export default validateRoutineTools;
