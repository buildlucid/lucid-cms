import { createMiddleware } from "hono/factory";
import { hasher } from "node-object-hash";
import type { LucidHonoContext } from "../../../types/hono.js";
import cacheKeys, { type HttpStaticValues } from "../../kv/cache-keys.js";
import { getHttpCacheNamespaceTokens } from "../../kv/http-cache.js";
import createServiceContext from "../utils/create-service-context.js";

const hashInstance = hasher({ sort: true, coerce: true });

type CacheOptions = {
	/** The time-to-live (TTL) for the cached response in seconds. */
	ttlSeconds: number;
	/**
	 * The mode for generating the cache key.
	 *
	 * - "path-only": only the path is used for the cache key, unless you specify includeHeaders
	 * - "include-query": the query parameters are included in the cache key
	 * - "static": supply staticKey to share one key across requests
	 */
	mode: "path-only" | "include-query" | "static";
	/** The headers to include in the cache key. */
	includeHeaders?: string[];
	/** The tags to add the cache key to. */
	tags?: string[] | ((c: LucidHonoContext) => string[]);
	/** Bypasses hash generation and uses a simple string key. Useful for endpoints with no variations. */
	staticKey?:
		| HttpStaticValues
		| ((c: LucidHonoContext) => HttpStaticValues | null);
	/**
	 * Extra request context to include in the cache key.
	 * Return an empty object to leave the key unchanged. Not supported alongside staticKey.
	 */
	keyContext?: (c: LucidHonoContext) => Record<string, unknown>;
	/** Skip both cache reads and writes for request-specific responses. */
	bypass?: (c: LucidHonoContext) => boolean;
};

/**
 * Generate a cache key based on the request context and options.
 */
const generateCacheKey = (
	c: LucidHonoContext,
	options: CacheOptions,
	namespaceTokens?: Record<string, string>,
) => {
	if (options.staticKey) {
		const staticKey =
			typeof options.staticKey === "function"
				? options.staticKey(c)
				: options.staticKey;

		if (!namespaceTokens || Object.keys(namespaceTokens).length === 0) {
			return staticKey;
		}

		return cacheKeys.http.response(
			hashInstance.hash({
				staticKey,
				namespaceTokens,
			}),
		);
	}

	const { mode = "include-query", includeHeaders = [] } = options;

	//* Scope cached links by deployment URL, even when KV is shared.
	const cacheObject: Record<string, unknown> = {
		url: c.get("config").url,
		path: c.req.path,
	};

	if (mode === "include-query") {
		//* Use the raw query string to preserve repeated filter values.
		cacheObject.query = new URL(c.req.url).search;
	}

	if (includeHeaders.length > 0) {
		cacheObject.headers = {};
		for (const headerName of includeHeaders) {
			const headerValue = c.req.header(headerName);
			if (headerValue) {
				// @ts-expect-error
				cacheObject.headers[headerName] = headerValue;
			}
		}
	}

	if (options.keyContext) {
		const keyContext = options.keyContext(c);
		if (Object.keys(keyContext).length > 0) {
			cacheObject.keyContext = keyContext;
		}
	}

	if (namespaceTokens && Object.keys(namespaceTokens).length > 0) {
		cacheObject.namespaceTokens = namespaceTokens;
	}

	return cacheKeys.http.response(hashInstance.hash(cacheObject));
};

/**
 * Check if the request should bypass the cache.
 */
const shouldBypassCache = (c: LucidHonoContext): boolean => {
	const cacheControl = c.req.header("Cache-Control");
	const pragma = c.req.header("Pragma");

	if (
		cacheControl?.includes("no-cache") ||
		cacheControl?.includes("no-store")
	) {
		return true;
	}

	if (pragma === "no-cache") {
		return true;
	}

	return false;
};

/**
 * Caches successful JSON response bodies in KV. Include every request value that
 * changes the response in the key, or use bypass for personalized responses.
 */
const cache = (options: CacheOptions) =>
	createMiddleware(async (c: LucidHonoContext, next) => {
		if (options.bypass?.(c)) {
			await next();
			c.header("Cache-Control", "private, no-store");
			c.header("Pragma", "no-cache");
			return;
		}
		if (shouldBypassCache(c)) {
			return await next();
		}

		const context = createServiceContext(c);
		const kv = context.kv;

		const tags =
			typeof options.tags === "function" ? options.tags(c) : options.tags;
		const namespaceTokens =
			tags && tags.length > 0
				? await getHttpCacheNamespaceTokens(context, tags)
				: undefined;
		const cacheKey = generateCacheKey(c, options, namespaceTokens);

		if (cacheKey === null) return await next();

		const cached = await kv.get<{ data: unknown; cachedAt: number }>(context, {
			key: cacheKey,
			hash: true,
		});
		if (cached !== null) {
			const age = Math.floor((Date.now() - cached.cachedAt) / 1000);
			c.header("X-Cache", "HIT");
			c.header("Age", age.toString());
			return c.json(cached.data);
		}

		await next();

		const response = c.res.clone();
		if (
			response.ok &&
			response.headers.get("content-type")?.includes("application/json")
		) {
			const data = await response.json();
			await kv.set(context, {
				key: cacheKey,
				value: {
					data: data,
					cachedAt: Date.now(),
				},
				ttlSeconds: options.ttlSeconds,
				hash: true,
			});
		}

		c.header("X-Cache", "MISS");
	});

export default cache;
