import type { ServiceContext } from "../../utils/services/types.js";
import type { AdapterLifecycleContext } from "../runtime/types.js";

/** Minimal message sent through a queue adapter; job data stays in the database. */
export type QueueDeliveryMessage = {
	readonly version: 1;
	readonly jobId: string;
	readonly availableAt: string;
};

/** Factory used to configure a queue adapter. */
export type QueueAdapter<T = undefined> = T extends undefined
	? () => QueueAdapterInstance | Promise<QueueAdapterInstance>
	: (options: T) => QueueAdapterInstance | Promise<QueueAdapterInstance>;

/** A configured queue adapter used to notify consumers about durable jobs. */
export type QueueAdapterInstance = {
	readonly type: "queue-adapter";
	/** Stable identifier persisted with each queued job. */
	readonly key: string;
	/** Delayed delivery capabilities enforced before a job is stored. */
	readonly support:
		| { readonly delayedDelivery: false }
		| {
				readonly delayedDelivery: true;
				/** Longest supported delay, or `null` when there is no limit. */
				readonly maxDelayMs: number | null;
		  };
	/** Optional hooks run with the other Lucid adapters. */
	readonly lifecycle?: {
		init?: (context: AdapterLifecycleContext) => Promise<void>;
		destroy?: (context: AdapterLifecycleContext) => Promise<void>;
	};
	/**
	 * Publishes durable jobs with at-least-once delivery. Throw `LucidError` on dispatch failure so
	 * Lucid retries with backoff.
	 */
	readonly publish: (
		context: ServiceContext,
		messages: readonly QueueDeliveryMessage[],
	) => Promise<void>;
};
