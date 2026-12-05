import { getAgents } from "../../../../libs/agent/registry.js";
import type { AgentDefinition } from "../../../../libs/agent/types.js";
import { hasAgentPermission } from "../../../../libs/permission/agent-permissions.js";
import type { AgentToolAuthority } from "../../../../libs/tools/types.js";
import type { ServiceContext } from "../../../../utils/services/types.js";

/**
 * Returns enabled, permitted sub-agents, restricted to listed agents when configured. System runs
 * always require a list.
 */
const getStartableAgents = (
	context: Pick<ServiceContext, "config">,
	props: { authority: AgentToolAuthority; agents?: readonly string[] },
): AgentDefinition[] => {
	if (props.authority.principal.type === "system" && !props.agents) return [];

	return getAgents(context.config).filter(
		(agent) =>
			(!props.agents || props.agents.includes(agent.key)) &&
			hasAgentPermission(props.authority, agent.key, "chat"),
	);
};

export default getStartableAgents;
