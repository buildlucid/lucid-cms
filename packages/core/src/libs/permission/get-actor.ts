import type { Actor } from "./actor.js";

/**
 * Builds the actor for services that record a user ID and agent run, eg. for hook `meta.actor`.
 * A null user is the system.
 */
const getActor = (data: {
	userId: number | null;
	agentRunId?: string | null;
}): Actor => {
	const agent = data.agentRunId ? { agentRunId: data.agentRunId } : {};
	if (data.userId === null) return { type: "system", ...agent };
	return { type: "user", userId: data.userId, ...agent };
};

export default getActor;
