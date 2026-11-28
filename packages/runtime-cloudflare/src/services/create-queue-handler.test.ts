import { expect, test, vi } from "vitest";
import constants from "../constants.js";
import createQueueHandler from "./create-queue-handler.js";

/** The props the Worker passes a queue handler, for a batch from `queue`. */
const createProps = (queue: string) => ({
	event: { queue, retryAll: vi.fn() },
	env: {
		[constants.QUEUE_ROUTES_BINDING]: {
			"my-site-lucid-queue": "jobs",
			"my-site-email-events": "EMAIL_EVENTS",
		},
	},
	ctx: { waitUntil: vi.fn() },
	invocation: {} as never,
});

test("sends each batch to the handler for its queue", async () => {
	const jobs = vi.fn(async () => undefined);
	const events = vi.fn(async () => undefined);
	const handler = createQueueHandler({
		jobs,
		EMAIL_EVENTS: events,
	});
	const props = createProps("my-site-email-events");

	await handler(props);

	expect(events).toHaveBeenCalledWith(props);
	expect(jobs).not.toHaveBeenCalled();
});

test("retries a batch from a queue without a handler", async () => {
	const jobs = vi.fn(async () => undefined);
	const props = createProps("another-queue");

	await createQueueHandler({ jobs })(props);

	expect(props.event.retryAll).toHaveBeenCalledOnce();
	expect(jobs).not.toHaveBeenCalled();
});
