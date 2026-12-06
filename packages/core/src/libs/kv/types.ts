import type { ServiceContext } from "../../utils/services/types.js";
import type { AdapterLifecycleContext } from "../runtime/types.js";

/** Factory that returns a configured adapter, synchronously or asynchronously. */
export type KvAdapter<T = undefined> = T extends undefined
	? () => KvAdapterInstance | Promise<KvAdapterInstance>
	: (options: T) => KvAdapterInstance | Promise<KvAdapterInstance>;

/** Key prefix applied before provider-specific key limits are checked, or `false` for none. */
export type KvPrefix = string | false;

export interface KvAdapterOptions {
	/**
	 * Prefixes every key, so a shared backing store can clear only the keys this Lucid instance
	 * owns. Defaults to `lucid`. `false` turns it off.
	 */
	prefix?: KvPrefix;
}

/**
 * Batch key input. Object form lets callers override key options per item.
 */
export type KvKeyInput =
	| string
	| {
			key: string;
			/**
			 * If true, the adapter should hash this key before performing the operation.
			 * Useful for KV backends with key size limits or performance issues with large keys.
			 */
			hash?: boolean;
	  };

/**
 * Batch set input. Object form keeps value and per-item write options together.
 */
export type KvSetInput<T = unknown> = {
	key: string;
	value: T;
	/** Hash the key before accessing the backing store. */
	hash?: boolean;
	/** Lifetime in seconds, relative to the write. */
	ttlSeconds?: number;
	/** Absolute expiry as a Unix timestamp in seconds. */
	expiresAtSeconds?: number;
};

export type KvGetParams = {
	key: string;
	/** Hash the key before accessing the backing store. */
	hash?: boolean;
};

export type KvSetParams<T = unknown> = {
	key: string;
	value: T;
	/** Hash the key before accessing the backing store. */
	hash?: boolean;
	/** Lifetime in seconds, relative to the write. */
	ttlSeconds?: number;
	/** Absolute expiry as a Unix timestamp in seconds. */
	expiresAtSeconds?: number;
};

export type KvHasParams = {
	key: string;
	/** Hash the key before accessing the backing store. */
	hash?: boolean;
};

export type KvDeleteParams = {
	key: string;
	/** Hash the key before accessing the backing store. */
	hash?: boolean;
};

export type KvGetManyParams = {
	keys: KvKeyInput[];
	/** Hash the key before accessing the backing store. */
	hash?: boolean;
};

export type KvSetManyParams<T = unknown> = {
	items: Array<KvSetInput<T>>;
	/** Hash the key before accessing the backing store. */
	hash?: boolean;
	/** Lifetime in seconds, relative to the write. */
	ttlSeconds?: number;
	/** Absolute expiry as a Unix timestamp in seconds. */
	expiresAtSeconds?: number;
};

export type KvDeleteManyParams = {
	keys: KvKeyInput[];
	/** Hash the key before accessing the backing store. */
	hash?: boolean;
};

export type KvIncrementParams = {
	key: string;
	/** Hash the key before accessing the backing store. */
	hash?: boolean;
	/** Lifetime in seconds, relative to the write. */
	ttlSeconds?: number;
	/** Absolute expiry as a Unix timestamp in seconds. */
	expiresAtSeconds?: number;
};

/** Result returned from an atomic counter increment operation. */
export interface KvIncrementResult {
	value: number;
	/** Lifetime in seconds, relative to the write. */
	ttlSeconds?: number;
}

/**
 * Optional KV capability for providers that can increment counters atomically.
 *
 * This is intentionally not required: eventually consistent stores such as
 * Cloudflare KV cannot provide the same semantics safely.
 */
export type KvIncrementCapability = {
	increment: (
		context: ServiceContext,
		params: KvIncrementParams,
	) => Promise<KvIncrementResult>;
};

/** Adapter contract used by Lucid. Use the context supplied to each operation for current request and transaction state. */
export type KvAdapterInstance = {
	/** The adapter type */
	type: "kv-adapter";
	/** Identifies the adapter, such as `redis`. Lowercase kebab-case. */
	key: string;
	/** Data is local to this machine and unavailable to other deployments. */
	local?: true;
	/**
	 * Lifecycle callbacks
	 */
	lifecycle?: {
		/** Initialize the adapter */
		init?: (context: AdapterLifecycleContext) => Promise<void>;
		/** Destroy the adapter */
		destroy?: (context: AdapterLifecycleContext) => Promise<void>;
	};
	/** Read a single key, returning null when the key is missing or expired. */
	get: <R>(context: ServiceContext, params: KvGetParams) => Promise<R | null>;
	/** Set a single key, optionally with an expiration. */
	set: <T>(context: ServiceContext, params: KvSetParams<T>) => Promise<void>;
	/** Check whether a non-expired key exists. */
	has: (context: ServiceContext, params: KvHasParams) => Promise<boolean>;
	/** Delete a single key. */
	delete: (context: ServiceContext, params: KvDeleteParams) => Promise<void>;
	/**
	 * Read many keys, preserving input order. Missing or expired keys should be
	 * returned with a null value.
	 */
	getMany: <R>(
		context: ServiceContext,
		params: KvGetManyParams,
	) => Promise<Array<{ key: string; value: R | null }>>;
	/** Set many keys. Adapters should use provider batch primitives where available. */
	setMany: <T>(
		context: ServiceContext,
		params: KvSetManyParams<T>,
	) => Promise<void>;
	/** Delete many keys. Adapters should use provider batch primitives where available. */
	deleteMany: (
		context: ServiceContext,
		params: KvDeleteManyParams,
	) => Promise<void>;
	/**
	 * Clear Lucid-owned keys under the adapter's prefix. Adapters configured with
	 * `prefix: false` may clear the whole backing store.
	 */
	clear: (context: ServiceContext) => Promise<void>;
} & Partial<KvIncrementCapability>;
