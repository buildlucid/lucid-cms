import { expect, test, vi } from "vitest";
import constants from "./constants.js";
import { createHostedWorker } from "./entry.js";

vi.mock("cloudflare:workers", () => ({ DurableObject: class {} }));

test("keeps the host Worker's own queues on its own queue handler", async () => {
	const handled: unknown[] = [];
	const lucidQueue = vi.fn(async () => undefined);
	const hostWorker = {
		fetch: () => new Response(),
		queue(batch: unknown) {
			this.handle(batch);
		},
		handle(batch: unknown) {
			handled.push(batch);
		},
	};
	const worker = createHostedWorker(
		{
			createInvocation: async () => ({ destroy: async () => undefined }),
		} as never,
		hostWorker,
		{ queue: lucidQueue },
	);
	const env = {
		[constants.QUEUE_ROUTES_BINDING]: { "my-site-lucid-queue": "jobs" },
	};
	const ctx = { waitUntil: vi.fn() };
	const lucidBatch = { queue: "my-site-lucid-queue", retryAll: vi.fn() };
	const hostBatch = { queue: "imports", retryAll: vi.fn() };

	await worker.queue?.(lucidBatch, env, ctx);
	await worker.queue?.(hostBatch, env, ctx);

	expect(lucidQueue).toHaveBeenCalledOnce();
	expect(lucidQueue).toHaveBeenCalledWith(
		expect.objectContaining({ event: lucidBatch }),
	);
	expect(handled).toEqual([hostBatch]);
});
