import type { ServiceContext } from "../../utils/services/types.js";
import purgeSharedCache from "../runtime/purge-shared-cache.js";
import cacheKeys from "./cache-keys.js";
import {
	getNamespaceTokens,
	invalidateNamespace,
	invalidateNamespaces,
} from "./namespaces.js";

const HTTP_NAMESPACE_PREFIX = "http-cache:";

/** Tags that responses in the runtime's shared cache carry, which are purged when they rotate. */
const SHARED_CACHE_TAGS = new Set<string>([cacheKeys.http.tags.contentMedia]);

const toHttpNamespace = (tag: string) => `${HTTP_NAMESPACE_PREFIX}${tag}`;

/**
 * Resolves the namespace token for each cache tag.
 */
export const getHttpCacheNamespaceTokens = async (
	context: ServiceContext,
	tags: string[],
): Promise<Record<string, string>> => {
	const namespaces = Array.from(new Set(tags)).map(toHttpNamespace);
	const namespaceTokens = await getNamespaceTokens(context, namespaces);

	const tagTokenPairs = tags.map((tag) => [
		tag,
		namespaceTokens[toHttpNamespace(tag)],
	]);

	return Object.fromEntries(tagTokenPairs);
};

/**
 * Invalidates a cache tag by rotating its namespace token, and purges it from the shared cache.
 */
export const invalidateHttpCacheTag = async (
	context: ServiceContext,
	tag: string,
) => {
	await Promise.all([
		invalidateNamespace(context, toHttpNamespace(tag)),
		purgeSharedCache(context, SHARED_CACHE_TAGS.has(tag) ? [tag] : []),
	]);
};

/**
 * Invalidates multiple cache tags by rotating namespace tokens, and purges them from the shared cache.
 */
export const invalidateHttpCacheTags = async (
	context: ServiceContext,
	tags: string[],
) => {
	await Promise.all([
		invalidateNamespaces(context, tags.map(toHttpNamespace)),
		purgeSharedCache(
			context,
			tags.filter((tag) => SHARED_CACHE_TAGS.has(tag)),
		),
	]);
};
