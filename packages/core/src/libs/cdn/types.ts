import type { AdapterLifecycleContext, SharedCache } from "../runtime/types.js";

/**
 * A CDN that serves and caches public media from Lucid's /cdn route.
 * Lucid tags cacheable responses and purges them after changes.
 */
export type CdnAdapterInstance = {
	type: "cdn-adapter";
	/** Identifies the adapter, such as `bunny-cdn`. Lowercase kebab-case. */
	key: string;
	/** The CDN origin that forwards requests to Lucid and is added to CSP. */
	url: string;
	/** Response headers and tag-based purging. */
	cache: SharedCache;
	lifecycle?: {
		init?: (context: AdapterLifecycleContext) => Promise<void>;
		destroy?: (context: AdapterLifecycleContext) => Promise<void>;
	};
};

/** Factory that returns a configured adapter, synchronously or asynchronously. */
export type CdnAdapter<T = undefined> = T extends undefined
	? () => CdnAdapterInstance | Promise<CdnAdapterInstance>
	: (options: T) => CdnAdapterInstance | Promise<CdnAdapterInstance>;

export type CdnConfig = {
	/** The CDN in front of Lucid. Public media URLs use its origin. */
	adapter?: CdnAdapter | CdnAdapterInstance | Promise<CdnAdapterInstance>;
};
