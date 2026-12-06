import constants from "../../../constants/constants.js";
import type { LucidHonoContext } from "../../../types/hono.js";
import type { ServiceContext } from "../../../utils/services/types.js";
import getSharedCaches from "../../runtime/get-shared-caches.js";
import type { SharedCachePolicy } from "../../runtime/types.js";

/** Per-request headers that must not be replayed from cache. */
const REQUEST_HEADERS = [
	constants.headers.requestId,
	"RateLimit-Limit",
	"RateLimit-Remaining",
	"RateLimit-Reset",
];

/** Marks a response as one the shared caches in front of Lucid may keep under the policy. */
const applySharedCache = (
	c: LucidHonoContext,
	context: ServiceContext,
	policy: SharedCachePolicy,
) => {
	const sharedCaches = getSharedCaches(context);
	if (sharedCaches.length === 0) return;

	c.set("sharedCachePolicy", policy);
	for (const name of REQUEST_HEADERS) c.header(name, undefined);

	for (const sharedCache of sharedCaches) {
		for (const [name, value] of Object.entries(
			sharedCache.headers(context, policy),
		)) {
			c.header(name, value);
		}
	}
};

export default applySharedCache;
