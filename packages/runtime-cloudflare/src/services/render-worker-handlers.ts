import { LucidError } from "@lucidcms/core/runtime";
import type { RuntimeArtifactCustom } from "@lucidcms/core/types";
import constants from "../constants.js";
import type { CloudflareWorkerHandlerArtifact } from "../types.js";
import isRecord from "../utils/is-record.js";

const isWorkerHandlerArtifact = (
	artifact: RuntimeArtifactCustom,
): artifact is CloudflareWorkerHandlerArtifact =>
	artifact.type === constants.WORKER_HANDLER_ARTIFACT_TYPE &&
	isRecord(artifact.custom) &&
	typeof artifact.custom.event === "string" &&
	typeof artifact.custom.module === "string" &&
	(artifact.custom.queue === undefined ||
		typeof artifact.custom.queue === "string");

/**
 * Generates Worker handler imports and routes named consumers through a shared `queue` handler.
 */
const renderWorkerHandlers = (artifacts: RuntimeArtifactCustom[]) => {
	const handlers = artifacts
		.filter(isWorkerHandlerArtifact)
		.map((artifact) => artifact.custom);
	const events = new Set(["fetch", "scheduled"]);
	const queues = new Set<string>();
	const eventHandlers: string[] = [];
	const queueHandlers: string[] = [];

	for (const [index, handler] of handlers.entries()) {
		if (handler.event === "queue") {
			if (handler.queue === undefined) {
				throw new LucidError({
					message: `The "queue" handler in "${handler.module}" doesn't name the queue it handles.`,
				});
			}
			if (queues.has(handler.queue)) {
				throw new LucidError({
					message: `The "${handler.queue}" queue already has a handler.`,
				});
			}
			queues.add(handler.queue);
			queueHandlers.push(`[${JSON.stringify(handler.queue)}]: handler${index}`);
			continue;
		}

		if (events.has(handler.event)) {
			throw new LucidError({
				message: `The "${handler.event}" Worker event already has a handler.`,
			});
		}
		events.add(handler.event);
		eventHandlers.push(`[${JSON.stringify(handler.event)}]: handler${index}`);
	}
	if (queueHandlers.length > 0) {
		eventHandlers.push(
			`["queue"]: createQueueHandler({ ${queueHandlers.join(", ")} })`,
		);
	}

	return {
		modules: handlers.map((handler) => handler.module),
		imports: [
			...handlers.map(
				(handler, index) =>
					`import handler${index} from ${JSON.stringify(handler.module)};`,
			),
			...(queueHandlers.length > 0
				? ['import { createQueueHandler } from "@lucidcms/cloudflare/entry";']
				: []),
		].join("\n"),
		handlers: `{ ${eventHandlers.join(", ")} }`,
	};
};

export default renderWorkerHandlers;
