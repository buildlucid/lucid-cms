import type {
	AgentRunStart,
	AgentRunWatch,
	EnvironmentVariables,
	HostedLucid,
	LucidErrorData,
	LucidInvocation,
	RuntimeAdapter,
	RuntimeArtifactCustom,
} from "@lucidcms/core/types";

/** The Worker execution context passed to event handlers. */
export type CloudflareExecutionContext = {
	waitUntil(promise: Promise<unknown>): void;
	passThroughOnException?: () => void;
};

/** The Worker event Lucid runs in: its bindings and, outside prerenders, its execution context. */
export type CloudflarePlatform = {
	env: EnvironmentVariables;
	ctx?: CloudflareExecutionContext;
};

/** Lucid inside a host's Worker, which also runs the Worker's own events with the event's bindings. */
export type CloudflareHostedLucid = Omit<HostedLucid, "createInvocation"> & {
	/** Creates an invocation for a Worker event, or for the host's current request when no event is given. */
	createInvocation(platform?: CloudflarePlatform): Promise<LucidInvocation>;
	/** Runs the host's handling of a request with its Worker event, which Lucid reads when the host passes a request on. */
	withPlatform<Result>(platform: CloudflarePlatform, run: () => Result): Result;
};

/** Cloudflare queue batch fields used by the router. */
export type QueueBatch = {
	queue: string;
	retryAll(): void;
};

/** Handles a Worker event, such as `queue`, with a Lucid invocation that lasts for the event. */
export type CloudflareWorkerHandler<Event = unknown> = (props: {
	event: Event;
	env: EnvironmentVariables;
	ctx: CloudflareExecutionContext;
	invocation: LucidInvocation;
}) => Promise<void>;

/** The RPC methods of the Durable Object that executes an agent run, which the Worker's agent runner calls. */
export type AgentRunObjectStub = {
	/** Opens the run's live stream, schedules execution through an alarm and returns its initial cursor. */
	start(input: AgentRunStart): Promise<string>;
	/** Streams the run's events as newline-delimited `AgentRunWatchLine` JSON. */
	watch(
		input: Pick<AgentRunWatch, "runId" | "cursor">,
	): Promise<ReadableStream<Uint8Array>>;
};

/** The Durable Object namespace bound as `LUCID_AGENT_RUNS`. */
export type AgentRunNamespace = {
	idFromName(name: string): unknown;
	get(id: unknown): AgentRunObjectStub;
};

/** One line of a watched run: an event with its stream cursor, or the error that ended the watch. */
export type AgentRunWatchLine =
	| { event: Parameters<AgentRunWatch["emit"]>[0]; id?: string }
	| { error: LucidErrorData };

/** The build artifact plugins add a Worker event handler with. */
export type CloudflareWorkerHandlerArtifact = RuntimeArtifactCustom<{
	/** The Worker event, such as `queue`. Lucid handles `fetch` and `scheduled`. */
	event: string;
	/** Module whose default export is a `CloudflareWorkerHandler`. */
	module: string;
	/** Queue handler route. Use `jobs` for Lucid jobs or a name from `consumers`. */
	queue?: string;
}> & {
	type: "cloudflare:worker-handler";
};

/** The prepare artifact adapters and plugins declare the Cloudflare bindings they need with. */
export type CloudflareBindingsArtifact = RuntimeArtifactCustom<{
	bindings?: CloudflareBindingsOptions;
}> & {
	type: "cloudflare:bindings";
};

/** Worker, binding and local server settings accepted by cloudflare(). */
export type CloudflareRuntimeOptions = {
	/**
	 * HTTP listener settings, as Node's `server` takes them. On Cloudflare they only apply locally, to
	 * `lucidcms dev` and `lucidcms preview`, and a deployed Worker ignores them.
	 */
	server?: {
		/** TCP port on which to listen. */
		port?: number;
		/** Network interface or hostname to bind. */
		hostname?: string;
	};
	/**
	 * Explicit Cloudflare bindings Lucid should declare for the Worker.
	 * Cloudflare-aware plugins and adapters can also provide these automatically.
	 */
	bindings?: CloudflareBindingsOptions;
	/**
	 * Enables Workers Cache for public media and purges entries when media changes.
	 * Supported on primary Lucid Workers without a framework host.
	 */
	cache?: boolean;
	/**
	 * Worker settings. `name` and `compatibilityDate` apply when the project has no `cloudflare.config.ts`, which sets its
	 * own otherwise.
	 */
	worker?: {
		/** The Worker's name. Defaults to the package name or project directory name. */
		name?: string;
		/** Defaults to Lucid's tested Cloudflare compatibility date. */
		compatibilityDate?: string;
		/** Compatibility flags the Worker needs besides `nodejs_compat`, which Lucid always adds. */
		compatibilityFlags?: string[];
	};
};

export type CloudflareKvNamespaceBindingOptions = {
	binding?: string;
	/** The KV namespace's ID. */
	namespaceId?: string;
};

export type CloudflareR2BucketBindingOptions = {
	binding?: string;
	bucketName?: string;
};

export type CloudflareQueueBindingOptions = {
	/** Cloudflare Queue binding name. */
	binding?: string;
	/** Queue name. Defaults to a name derived from the worker and binding. */
	queueName?: string;
	/** Queue consumer options. */
	consumer?: {
		/** Maximum messages Cloudflare delivers in one batch. */
		maxBatchSize?: number;
		/** Maximum delivery retries managed by Cloudflare. */
		maxRetries?: number;
		/** Maximum concurrent Cloudflare consumer invocations. */
		maxConcurrency?: number;
	};
};

/** Options for a queue the Worker consumes without a producer binding. */
export type CloudflareQueueConsumerOptions = Pick<
	CloudflareQueueBindingOptions,
	"queueName" | "consumer"
>;

export type CloudflareImagesBindingOptions = {
	binding?: string;
};

export type CloudflareEmailBindingOptions = {
	/** Send Email binding name. */
	binding?: string;
	/** Restricts the binding to these sender addresses. */
	allowedSenderAddresses?: string[];
};

export type CloudflareBindingsOptions = {
	kv?: true | string | CloudflareKvNamespaceBindingOptions;
	r2?: true | string | CloudflareR2BucketBindingOptions;
	queues?: true | string | CloudflareQueueBindingOptions;
	images?: true | string | CloudflareImagesBindingOptions;
	email?: true | string | CloudflareEmailBindingOptions;
	/** Consumer-only queues. Queue names default to `<worker name>-<consumer name>`. */
	consumers?: Record<string, CloudflareQueueConsumerOptions>;
};

export type CloudflareRuntimeOptionsFactory = (
	env: EnvironmentVariables,
) => CloudflareRuntimeOptions | Promise<CloudflareRuntimeOptions>;

export type CloudflareRuntimeOptionsValue =
	| CloudflareRuntimeOptions
	| CloudflareRuntimeOptionsFactory;

export type CloudflareRuntimeAdapter = RuntimeAdapter & {
	getOptions: () => CloudflareRuntimeOptions | undefined;
	resolveOptions: (env: EnvironmentVariables) => Promise<void>;
};
