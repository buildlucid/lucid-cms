export const deployNotificationKeys = {
	failed: (deployKey: string) => `deploys:${deployKey}:failed`,
	succeeded: (deployKey: string) => `deploys:${deployKey}:succeeded`,
};
