import { getAgents } from "../../../libs/agent/registry.js";
import { isAiFeatureEnabled } from "../../../libs/config/ai-features.js";
import type { AgentRoutineSource } from "../../../types/response.js";
import type { ServiceFn } from "../../../utils/services/types.js";
import getAiAccess from "../../connection/get-ai-access.js";

/**
 * Whether the AI features a code routine `requires` are on, in the config and the organization's
 * AI access. Admin routines require none.
 */
const checkRoutineRequirements: ServiceFn<
	[{ agentKey: string; key: string | null; source: AgentRoutineSource }],
	boolean
> = async (context, input) => {
	if (input.source !== "code") return { error: undefined, data: true };

	const requires =
		getAgents(context.config)
			.find((agent) => agent.key === input.agentKey)
			?.routines.find((routine) => routine.key === input.key)?.requires ?? [];
	if (requires.length === 0) return { error: undefined, data: true };

	const aiAccess = await getAiAccess(context, {});
	if (aiAccess.error) return aiAccess;

	return {
		error: undefined,
		data: requires.every((feature) =>
			isAiFeatureEnabled(context.config, feature, aiAccess.data),
		),
	};
};

export default checkRoutineRequirements;
