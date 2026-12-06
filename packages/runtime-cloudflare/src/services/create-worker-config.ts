import type { WorkerConfig } from "@cloudflare/config";
import type { WorkerConfig as ParsedWorkerConfig } from "@cloudflare/vite-plugin";
import { LucidError } from "@lucidcms/core/runtime";
import type { LucidRole, RuntimeArtifactCustom } from "@lucidcms/core/types";
import constants, {
	AGENT_RUNS_BINDING,
	AGENT_RUNS_EXPORT,
	REQUEST_SIGNAL_DEFAULT_DATE,
} from "../constants.js";
import type {
	CloudflareQueueBindingOptions,
	CloudflareRuntimeOptions,
} from "../types.js";
import {
	mergeCloudflareBindings,
	normalizeCloudflareBindings,
} from "../utils/bindings.js";
import defaultResourceName from "../utils/default-resource-name.js";
import getArtifactBindings from "../utils/get-artifact-bindings.js";

type WorkerEnv = NonNullable<ParsedWorkerConfig["env"]>;
/** The Durable Object exports Lucid declares, which suit both the Vite plugin's config and `cloudflare.config.ts`. */
type LucidExports = Record<
	string,
	{ type: "durable-object"; storage: "sqlite" }
>;
type WorkerTriggers = NonNullable<ParsedWorkerConfig["triggers"]>;
/** Lucid's Worker settings, which `mergeWorkerConfig` combines with the Worker's own. */
export type LucidWorkerConfig = Omit<ParsedWorkerConfig, "exports"> & {
	exports: LucidExports;
};
type LucidTrigger = Extract<
	WorkerTriggers[number],
	{ type: "scheduled" | "queue" }
>;

/**
 * Adds Lucid's Worker settings without overriding declared settings. `--remote` connects
 * remote resources. Content Workers omit job triggers and reject Lucid queue consumers and caching.
 */
const createWorkerConfig = (props: {
	name: string;
	compatibilityDate: string;
	entrypoint: string;
	role: LucidRole;
	options?: CloudflareRuntimeOptions;
	artifacts: RuntimeArtifactCustom[];
	/** Env variable names to declare as secrets, which Cloudflare requires at deploy. */
	secrets: string[];
	/** The Worker's own settings, from `cloudflare.config.ts` or the Cloudflare plugin's defaults. */
	worker?: Pick<
		WorkerConfig,
		"env" | "compatibilityFlags" | "triggers" | "cache"
	> & {
		exports?: Record<string, unknown>;
	};
	/** Connects Lucid's bindings to their deployed resources during development, for `--remote`. */
	remote?: boolean;
}): LucidWorkerConfig => {
	//* Media writes cannot purge a separate content Worker's cache.
	if (props.options?.cache && props.role === "content") {
		throw new LucidError({
			message:
				"The Cloudflare runtime's `cache` option isn't supported on content Workers yet.",
		});
	}

	const dev = props.remote ? { dev: { remote: true } } : {};
	const bindings = normalizeCloudflareBindings(
		mergeCloudflareBindings(
			getArtifactBindings(props.artifacts),
			props.options?.bindings,
		),
	);

	const workerEnv = props.worker?.env ?? {};
	const env: WorkerEnv = {};
	const triggers: WorkerTriggers = [];
	const queueRoutes: Record<string, string> = {};

	/** Adds a trigger unless the Worker runs no jobs or declares the same schedule or queue consumer itself. */
	const addTrigger = (trigger: LucidTrigger) => {
		if (props.role === "content") return;

		const declared = props.worker?.triggers?.some((existing) =>
			existing.type === "scheduled" && trigger.type === "scheduled"
				? existing.schedule === trigger.schedule
				: existing.type === "queue" &&
					trigger.type === "queue" &&
					existing.name === trigger.name,
		);
		if (!declared) triggers.push(trigger);
	};

	const toQueueTrigger = (
		name: string,
		consumer: CloudflareQueueBindingOptions["consumer"],
	): LucidTrigger => ({
		type: "queue",
		name,
		...(consumer?.maxBatchSize !== undefined && {
			maxBatchSize: consumer.maxBatchSize,
		}),
		...(consumer?.maxRetries !== undefined && {
			maxRetries: consumer.maxRetries,
		}),
		...(consumer?.maxConcurrency !== undefined && {
			maxConcurrency: consumer.maxConcurrency,
		}),
	});

	const addQueueConsumer = (
		name: string,
		route: string,
		consumer: CloudflareQueueBindingOptions["consumer"],
	) => {
		if (
			props.role === "content" &&
			props.worker?.triggers?.some(
				(trigger) => trigger.type === "queue" && trigger.name === name,
			)
		) {
			throw new LucidError({
				message: `Content role Workers don't consume Lucid's queues. Remove the "${name}" queue consumer from the Worker's triggers.`,
			});
		}
		if (Object.hasOwn(queueRoutes, name)) {
			throw new LucidError({
				message: `The "${name}" queue is used by both ${queueRoutes[name]} and ${route}. Give each its own queue.`,
			});
		}

		addTrigger(toQueueTrigger(name, consumer));
		queueRoutes[name] = route;
	};

	/** Adds a binding unless the Worker declares it, when `--remote` still connects its declaration of a Lucid resource. */
	const addBinding = (name: string, binding: WorkerEnv[string]) => {
		const declared = workerEnv[name];
		if (!(name in workerEnv)) {
			env[name] = binding;
		} else if (
			props.remote &&
			declared &&
			(declared.type === "kv" ||
				declared.type === "r2" ||
				declared.type === "queue" ||
				declared.type === "images" ||
				declared.type === "send-email")
		) {
			env[name] = { ...declared, dev: { ...declared.dev, remote: true } };
		}
	};

	addTrigger({ type: "scheduled", schedule: constants.JOB_SCHEDULER_CRON });
	for (const name of props.secrets) addBinding(name, { type: "secret" });
	addBinding(constants.ASSETS_BINDING, { type: "assets" });

	//* Always declare the agent run Durable Object so removing agents never requires a deleted export.
	const exports: LucidExports = {};
	addBinding(AGENT_RUNS_BINDING, {
		type: "durable-object",
		worker: props.name,
		exportName: AGENT_RUNS_EXPORT,
	});
	if (!props.worker?.exports?.[AGENT_RUNS_EXPORT]) {
		exports[AGENT_RUNS_EXPORT] = { type: "durable-object", storage: "sqlite" };
	}

	if (bindings.kv) {
		addBinding(bindings.kv.binding, {
			type: "kv",
			...(bindings.kv.namespaceId && { id: bindings.kv.namespaceId }),
			...dev,
		});
	}

	if (bindings.r2) {
		addBinding(bindings.r2.binding, {
			type: "r2",
			name:
				bindings.r2.bucketName ??
				defaultResourceName(props.name, bindings.r2.binding),
			...dev,
		});
	}

	if (bindings.queues) {
		const declared = workerEnv[bindings.queues.binding];
		const name =
			(declared && declared.type === "queue" ? declared.name : undefined) ??
			bindings.queues.queueName ??
			defaultResourceName(props.name, bindings.queues.binding);

		addBinding(bindings.queues.binding, { type: "queue", name, ...dev });
		addQueueConsumer(
			name,
			constants.JOBS_QUEUE_ROUTE,
			bindings.queues.consumer,
		);
	}

	for (const [consumerName, options] of Object.entries(bindings.consumers)) {
		addQueueConsumer(
			options.queueName ?? defaultResourceName(props.name, consumerName),
			consumerName,
			options.consumer,
		);
	}

	if (bindings.images) {
		addBinding(bindings.images.binding, { type: "images", ...dev });
	}

	if (bindings.email) {
		addBinding(bindings.email.binding, {
			type: "send-email",
			...(bindings.email.allowedSenderAddresses && {
				allowedSenderAddresses: bindings.email.allowedSenderAddresses,
			}),
			...dev,
		});
	}

	//* Check for binding and secret name collisions after both have been merged.
	if (props.role !== "content" && Object.keys(queueRoutes).length > 0) {
		if (
			constants.QUEUE_ROUTES_BINDING in workerEnv ||
			constants.QUEUE_ROUTES_BINDING in env
		) {
			throw new LucidError({
				message: `\`${constants.QUEUE_ROUTES_BINDING}\` is reserved for Lucid's queue routing. Rename the binding or secret that uses it.`,
			});
		}
		env[constants.QUEUE_ROUTES_BINDING] = {
			type: "json",
			value: queueRoutes,
		};
	}

	const declaredFlags = [
		...(props.options?.worker?.compatibilityFlags ?? []),
		...(props.worker?.compatibilityFlags ?? []),
	];
	//* a request's invocation also ends when its client leaves, on dates before this is the default
	const requestSignal =
		props.compatibilityDate < REQUEST_SIGNAL_DEFAULT_DATE &&
		!declaredFlags.includes("disable_request_signal");

	return {
		name: props.name,
		compatibilityDate: props.compatibilityDate,
		compatibilityFlags: Array.from(
			new Set([
				...(props.options?.worker?.compatibilityFlags ?? []),
				"nodejs_compat",
				...(requestSignal ? ["enable_request_signal"] : []),
			]),
		).filter((flag) => !props.worker?.compatibilityFlags?.includes(flag)),
		entrypoint: props.entrypoint,
		env,
		exports,
		triggers,
		...(props.options?.cache && {
			cache: { ...props.worker?.cache, enabled: true },
		}),
	};
};

export default createWorkerConfig;
