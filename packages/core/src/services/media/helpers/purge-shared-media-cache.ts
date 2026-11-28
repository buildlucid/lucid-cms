import constants from "../../../constants/constants.js";
import cacheKeys from "../../../libs/kv/cache-keys.js";
import purgeSharedCache from "../../../libs/runtime/purge-shared-cache.js";
import type { ServiceContext } from "../../../utils/services/types.js";

/**
 * Purges media files, crops and posters after commit. Large batches purge all media.
 */
const purgeSharedMediaCache = (context: ServiceContext, ids: number[]) =>
	purgeSharedCache(context, ids.map(cacheKeys.sharedCache.mediaSingle), {
		coveredBy: cacheKeys.sharedCache.media,
		limit: constants.media.sharedCachePurgeLimit,
	});

export default purgeSharedMediaCache;
