import {
	createAdminDocumentExtension,
	handleDevTask,
	handleHostRequest,
} from "@lucidcms/core/runtime";
import type { EnvironmentVariables, LucidBuild } from "@lucidcms/core/types";
import adminShellExtension from "./services/admin-shell-extension.js";
import createAgentRunObject from "./services/create-agent-run-object.js";
import createHostCache, {
	runtimeHostKeys,
} from "./services/create-host-cache.js";
import createHostGetter from "./services/create-host-getter.js";
import createScheduledHandler from "./services/create-scheduled-handler.js";
import keepOutOfSharedCache from "./services/keep-out-of-shared-cache.js";
import platformContextExtension from "./services/platform-context-extension.js";
import wrapWorkerHandlers from "./services/wrap-worker-handlers.js";
import type {
	CloudflareExecutionContext,
	CloudflareHostedLucid,
	CloudflareWorkerHandler,
	QueueBatch,
} from "./types.js";
import getQueueRoute from "./utils/get-queue-route.js";

/** The generated Worker's hosts, which its handlers and Durable Objects share for the isolate's lifetime. */
const workerHosts = createHostCache();

/** Settings the generated Worker entry passes from the runtime's options. */
type WorkerOptions = {
	/** Serves public media from Workers Cache, which the Worker's config turns on, and keeps other responses out of it. */
	cache?: boolean;
};

/** A Worker's `fetch`, such as the one a host's Worker module exports. */
type WorkerFetch = (
	request: Request,
	env: EnvironmentVariables,
	ctx: CloudflareExecutionContext,
) => Response | Promise<Response>;

type WorkerQueue = (
	batch: QueueBatch,
	env: EnvironmentVariables,
	ctx: CloudflareExecutionContext,
) => unknown;

/** Creates the generated project Worker's Lucid `fetch`, `scheduled` and plugin handlers, using build-carried admin documents and Vite tasks during development and static admin assets in builds. */
export const createWorker = (
	build: LucidBuild,
	handlers: Record<string, CloudflareWorkerHandler> = {},
	options: WorkerOptions = {},
) => {
	const getHost = createHostGetter(build, workerHosts, options);

	const httpExtensions = [
		platformContextExtension,
		build.admin
			? createAdminDocumentExtension(build.admin.html)
			: adminShellExtension,
	];

	const createBackgroundInvocation = async (
		env: EnvironmentVariables,
		ctx: CloudflareExecutionContext,
	) => {
		const host = await getHost(runtimeHostKeys.background, env, ctx);
		return host.createInvocation({ env });
	};

	return {
		...wrapWorkerHandlers(handlers, createBackgroundInvocation),
		fetch: async (
			request: Request,
			env: EnvironmentVariables,
			ctx: CloudflareExecutionContext,
		) => {
			const host = await getHost(
				runtimeHostKeys.http,
				env,
				ctx,
				httpExtensions,
			);

			if (build.dev) {
				const task = await handleDevTask({
					request,
					host,
					dev: build.dev,
					env,
				});
				if (task) return task;
			}

			const response = await handleHostRequest(host, {
				request,
				executionContext: ctx,
				env,
			});
			return options.cache ? keepOutOfSharedCache(request, response) : response;
		},
		scheduled: createScheduledHandler(createBackgroundInvocation),
	};
};

/** Creates the generated project Worker's agent run Durable Object class, which shares the Worker's Lucid host. */
export const createAgentRuns = (
	build: LucidBuild,
	options: WorkerOptions = {},
) => {
	const getHost = createHostGetter(build, workerHosts, options);

	return createAgentRunObject(async (env, ctx) => {
		const host = await getHost(runtimeHostKeys.background, env, ctx);
		return host.createInvocation({ env });
	});
};

/**
 * Adds Lucid's scheduled and plugin handlers while preserving the host's own queues.
 * Runs the host's fetch with the platform context Lucid uses for forwarded requests.
 */
export const createHostedWorker = (
	lucid: CloudflareHostedLucid,
	hostWorker: { fetch: WorkerFetch; queue?: WorkerQueue },
	handlers: Record<string, CloudflareWorkerHandler> = {},
) => {
	const createInvocation = (
		env: EnvironmentVariables,
		ctx: CloudflareExecutionContext,
	) => lucid.createInvocation({ env, ctx });
	const lucidHandlers = wrapWorkerHandlers(handlers, createInvocation);
	const lucidQueue = lucidHandlers.queue;

	return {
		...hostWorker,
		...lucidHandlers,
		...(lucidQueue &&
			hostWorker.queue && {
				queue: (
					batch: QueueBatch,
					env: EnvironmentVariables,
					ctx: CloudflareExecutionContext,
				) => {
					if (getQueueRoute(env, batch.queue) !== undefined) {
						return lucidQueue(batch, env, ctx);
					}
					//* Preserve the host handler's `this` binding.
					return hostWorker.queue?.(batch, env, ctx);
				},
			}),
		fetch: (
			request: Request,
			env: EnvironmentVariables,
			ctx: CloudflareExecutionContext,
		) =>
			lucid.withPlatform({ env, ctx }, () =>
				hostWorker.fetch(request, env, ctx),
			),
		scheduled: createScheduledHandler(createInvocation),
	};
};

/** Creates the agent run Durable Object class for a host's Worker, which shares Lucid's hosted instance. */
export const createHostedAgentRuns = (lucid: CloudflareHostedLucid) =>
	createAgentRunObject((env, ctx) => lucid.createInvocation({ env, ctx }));

export { default as createQueueHandler } from "./services/create-queue-handler.js";
