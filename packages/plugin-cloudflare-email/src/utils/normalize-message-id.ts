/** Removes angle brackets so binding and event message IDs match. */
const normalizeMessageId = (messageId: string) =>
	messageId.trim().replace(/^<(.*)>$/, "$1");

export default normalizeMessageId;
