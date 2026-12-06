/** Request notification keys, with review notifications scoped to each recipient. */
export const requestNotificationKeys = {
	review: (requestId: number, userId: number) =>
		`requests:${requestId}:review:${userId}`,
	ready: (requestId: number) => `requests:${requestId}:ready`,
	failed: (requestId: number) => `requests:${requestId}:failed`,
};
