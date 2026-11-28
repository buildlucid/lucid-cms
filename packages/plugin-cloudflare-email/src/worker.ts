import type { CloudflareWorkerHandler } from "@lucidcms/cloudflare/types";
import { logScopes, recordEmailDeliveryEvent } from "@lucidcms/core/extension";
import { logger } from "@lucidcms/core/runtime";
import { EVENT_RETRY_DELAY_SECONDS, PLUGIN_KEY } from "./constants.js";
import parseDeliveryEvent from "./utils/parse-delivery-event.js";

/** Records delivery events and retries those that arrive before their send is stored. */
const queue: CloudflareWorkerHandler<MessageBatch> = async ({
	event: batch,
	invocation,
}) => {
	const context = await invocation.getServiceContext();

	const consume = async (message: Message) => {
		try {
			const event = parseDeliveryEvent(message.body);
			if (!event) {
				logger.warn({
					message: "Ignoring a message that isn't an Email Sending event",
					owner: PLUGIN_KEY,
					scope: logScopes.emailAdapter,
				});
				message.ack();
				return;
			}

			const recordRes = await recordEmailDeliveryEvent(context, event);
			if (recordRes.error) {
				logger.error({
					message: "Failed to record an email delivery event",
					owner: PLUGIN_KEY,
					scope: logScopes.emailAdapter,
					data: { messageId: event.externalMessageId },
				});
				message.retry();
				return;
			}
			if (recordRes.data === "not-found") {
				logger.warn({
					message: "Retrying an email delivery event with no matching send",
					owner: PLUGIN_KEY,
					scope: logScopes.emailAdapter,
					data: {
						messageId: event.externalMessageId,
						attempts: message.attempts,
					},
				});
				message.retry({ delaySeconds: EVENT_RETRY_DELAY_SECONDS });
				return;
			}

			message.ack();
		} catch (error) {
			logger.error({
				message: "Error recording an email delivery event",
				owner: PLUGIN_KEY,
				scope: logScopes.emailAdapter,
				data: {
					error: error instanceof Error ? error.message : String(error),
				},
			});
			message.retry();
		}
	};

	await Promise.all(batch.messages.map(consume));
};

export default queue;
