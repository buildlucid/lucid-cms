/** Keys for the agent notifications that are resolved later. */
export const agentNotificationKeys = {
	input: (conversationId: string) =>
		`agents:conversations:${conversationId}:input`,
	review: (conversationId: string) =>
		`agents:conversations:${conversationId}:review`,
	routineFailed: (routineId: string) => `agents:routines:${routineId}:failed`,
};
