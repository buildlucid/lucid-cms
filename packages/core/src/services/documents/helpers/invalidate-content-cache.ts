import cacheKeys from "../../../libs/kv/cache-keys.js";
import { invalidateHttpCacheTags } from "../../../libs/kv/http-cache.js";
import type { ServiceContext } from "../../../utils/services/types.js";

/**
 * Invalidates one version if specified, or all versions otherwise. Always rotates the collection
 * tag for reads that depend on multiple versions.
 */
const invalidateContentDocumentCache = async (
	context: ServiceContext,
	collectionKey: string,
	version?: string,
) => {
	await invalidateHttpCacheTags(context, [
		cacheKeys.http.tags.contentDocuments,
		cacheKeys.http.tags.contentDocumentsCollection(collectionKey),
		version === undefined
			? cacheKeys.http.tags.contentDocumentsEveryVersion(collectionKey)
			: cacheKeys.http.tags.contentDocumentsVersion(collectionKey, version),
	]);
};

export default invalidateContentDocumentCache;
