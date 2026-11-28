import { logger } from "@lucidcms/core/runtime";
import type { CloudflareWorkerHandler, QueueBatch } from "../types.js";
import getQueueRoute from "../utils/get-queue-route.js";

/** Sends each batch to the plugin handler for its queue's route, retrying batches with none. */
const createQueueHandler =
	<Batch extends QueueBatch>(
		handlers: Record<string, CloudflareWorkerHandler<Batch>>,
	): CloudflareWorkerHandler<Batch> =>
	async (props) => {
		const route = getQueueRoute(props.env, props.event.queue);
		const handler =
			route !== undefined && Object.hasOwn(handlers, route)
				? handlers[route]
				: undefined;

		if (!handler) {
			logger.error({
				message: "No handler for a Cloudflare queue batch",
				data: { queue: props.event.queue },
			});
			props.event.retryAll();
			return;
		}

		await handler(props);
	};

export default createQueueHandler;
