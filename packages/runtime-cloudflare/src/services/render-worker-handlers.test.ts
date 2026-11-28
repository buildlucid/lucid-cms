import { expect, test } from "vitest";
import constants from "../constants.js";
import renderWorkerHandlers from "./render-worker-handlers.js";

const handlerArtifact = (event: string, module: string, queue?: string) => ({
	type: constants.WORKER_HANDLER_ARTIFACT_TYPE,
	custom: { event, module, ...(queue && { queue }) },
});

test("maps each plugin event to its handler module", () => {
	const rendered = renderWorkerHandlers([
		handlerArtifact("email", "@example/plugin/worker"),
		{ type: "other", custom: {} },
	]);

	expect(rendered.imports).toBe(
		'import handler0 from "@example/plugin/worker";',
	);
	expect(rendered.handlers).toBe('{ ["email"]: handler0 }');
});

test("routes each queue's batches to the handler that names it", () => {
	const rendered = renderWorkerHandlers([
		handlerArtifact("queue", "@example/jobs/worker", "jobs"),
		handlerArtifact("queue", "@example/events/worker", "LUCID_EMAIL_EVENTS"),
	]);

	expect(rendered.imports).toBe(
		[
			'import handler0 from "@example/jobs/worker";',
			'import handler1 from "@example/events/worker";',
			'import { createQueueHandler } from "@lucidcms/cloudflare/entry";',
		].join("\n"),
	);
	expect(rendered.handlers).toBe(
		'{ ["queue"]: createQueueHandler({ ["jobs"]: handler0, ["LUCID_EMAIL_EVENTS"]: handler1 }) }',
	);
});

test("rejects events and queues that already have a handler, and unnamed queues", () => {
	expect(() =>
		renderWorkerHandlers([handlerArtifact("fetch", "@example/plugin/worker")]),
	).toThrow('The "fetch" Worker event already has a handler.');
	expect(() =>
		renderWorkerHandlers([
			handlerArtifact("queue", "@example/a/worker", "LUCID_QUEUE"),
			handlerArtifact("queue", "@example/b/worker", "LUCID_QUEUE"),
		]),
	).toThrow('The "LUCID_QUEUE" queue already has a handler.');
	expect(() =>
		renderWorkerHandlers([handlerArtifact("queue", "@example/a/worker")]),
	).toThrow(
		`The "queue" handler in "@example/a/worker" doesn't name the queue it handles.`,
	);
});
