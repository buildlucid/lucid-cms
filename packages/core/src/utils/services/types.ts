import type { AgentRunnerInstance } from "../../libs/agent/types.js";
import type { CaptchaAdapterInstance } from "../../libs/captcha/types.js";
import type { CdnAdapterInstance } from "../../libs/cdn/types.js";
import type LucidDatabase from "../../libs/db/client/lucid-database.js";
import type { DatabaseConnection } from "../../libs/db/types.js";
import type { EmailAdapterInstance } from "../../libs/email/types.js";
import type { TranslationStore, Translator } from "../../libs/i18n/types.js";
import type { KvAdapterInstance } from "../../libs/kv/types.js";
import type { ResolvedMediaDelivery } from "../../libs/media-delivery/types.js";
import type { ResolvedMediaStorageAdapter } from "../../libs/media-storage/types.js";
import type { QueueAdapterInstance } from "../../libs/queue/types.js";
import type {
	AdapterRuntimeContext,
	EnvironmentVariables,
} from "../../libs/runtime/types.js";
import type { ResolvedLucidConfig } from "../../types/config.js";
import type { LucidErrorData } from "../../types/errors.js";

/** Inputs for building a service context from resolved Lucid runtime values. */
export type CreateServiceContextOptions = {
	/** Resolved Lucid config to build the service context from. */
	config: ResolvedLucidConfig;
	/** Live database connection owned by the current runtime or invocation. */
	database: DatabaseConnection;
	/** Prebuilt managed database boundary for the current runtime or invocation. */
	db?: LucidDatabase;
	/** Translation store resolved alongside the config. */
	translationStore: TranslationStore;
	/** Optional runtime env bindings associated with the context. */
	env?: EnvironmentVariables | null;
	/** Optional runtime context associated with the context. */
	runtimeContext?: AdapterRuntimeContext;
	/** Optional job delivery adapter instance available to services. */
	queue?: QueueAdapterInstance;
	/** Optional KV adapter instance available to services. */
	kv?: KvAdapterInstance;
	/** Optional initialized media storage adapters available to services. */
	mediaStorage?: ResolvedMediaStorageAdapter[];
	/** Optional initialized media delivery, combined with storage adapters' own delivery and the same `cdn`. */
	mediaDelivery?: ResolvedMediaDelivery;
	/** Optional initialized email adapter instance available to services. */
	email?: EmailAdapterInstance;
	/** Optional initialized captcha adapter, with `null` when none is configured. */
	captcha?: CaptchaAdapterInstance | null;
	/** Optional initialized CDN adapter, with `null` when none is configured. */
	cdn?: CdnAdapterInstance | null;
	/** Runtime-supplied agent runner, with omitted or `null` values selecting inline execution. */
	agentRunner?: AgentRunnerInstance | null;
	/** Request metadata, with an omitted URL falling back to `config.url`. */
	request?: {
		url?: string;
		ipAddress?: string | null;
	};
};

/** Database, adapters and request information passed to custom services, hooks and jobs. Use the supplied context for work in the current transaction. */
export type ServiceContext = {
	db: LucidDatabase;
	config: ResolvedLucidConfig;
	env: EnvironmentVariables | null;
	runtimeContext?: AdapterRuntimeContext;
	queue: QueueAdapterInstance;
	kv: KvAdapterInstance;
	/** Every configured storage adapter, empty when media storage is off. Each file is read through the adapter that stored it. */
	mediaStorage: ResolvedMediaStorageAdapter[];
	/** The delivery adapter, combined with the delivery storage adapters give for their own files. */
	mediaDelivery: ResolvedMediaDelivery;
	email: EmailAdapterInstance;
	/** Verifies captcha tokens, or `null` when no captcha adapter is configured. Use `toolkit.captcha` in custom routes. */
	captcha: CaptchaAdapterInstance | null;
	/** The CDN in front of Lucid, or `null` when there is none. Purges reach it through Lucid's cache tags. */
	cdn: CdnAdapterInstance | null;
	/** Executes agent runs beyond the initiating request or job, with `null` selecting inline execution. */
	agentRunner: AgentRunnerInstance | null;
	translate: Translator;
	request: {
		/** The request URL, or `config.url` outside a request. */
		url: string;
		/** The connecting client IP address when the service runs in an HTTP request context. */
		ipAddress?: string | null;
		/** The resolved CMS interface locale for server-side display messages. */
		locale: string;
	};
};
export type ServiceProps<T> = {
	serviceConfig?: ServiceContext;
	data?: T;
	[key: string]: unknown;
};

/** Error handling and transaction options for `serviceWrapper`. */
export type ServiceWrapperConfig = {
	/** Start a transaction when supported. Existing transactions are reused. */
	transaction: boolean;
	/**
	 * Inside an existing transaction, runs in a savepoint, so a failure undoes this service's work
	 * and its `afterRollback` work runs, even when the caller carries on and commits. Defaults to false.
	 */
	isolate?: boolean;
	/** Fallback error details merged with service errors. */
	defaultError?: Omit<Partial<LucidErrorData>, "issues" | "errors">;
	/** Log caught exceptions. Defaults to false. */
	logError?: boolean;
};

/** An async result with either data or an error. Check `error` before using `data`. */
export type ServiceResponse<T> = Promise<
	{ error: LucidErrorData; data: undefined } | { error: undefined; data: T }
>;

/** A service that receives its context first and returns a Lucid result. */
export type ServiceFn<T extends unknown[], R> = (
	service: ServiceContext,
	...args: T
) => ServiceResponse<R>;
