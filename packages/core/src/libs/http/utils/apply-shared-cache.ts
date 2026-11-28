import constants from "../../../constants/constants.js";
import type { LucidHonoContext } from "../../../types/hono.js";
import getSharedCaches from "../../runtime/get-shared-caches.js";
import type { SharedCachePolicy } from "../../runtime/types.js";

/** Per-request headers that must not be replayed from cache. */
const REQUEST_HEADERS = [
	constants.headers.requestId,
	"RateLimit-Limit",
	"RateLimit-Remaining",
	"RateLimit-Reset",
];

const applySharedCache = (c: LucidHonoContext, policy: SharedCachePolicy) => {
	const sharedCaches = getSharedCaches({
		runtimeContext: c.get("runtimeContext"),
		cdn: c.get("cdn"),
	});
	if (sharedCaches.length === 0) return;

	c.set("sharedCachePolicy", policy);
	for (const name of REQUEST_HEADERS) c.header(name, undefined);

	for (const sharedCache of sharedCaches) {
		for (const [name, value] of Object.entries(sharedCache.headers(policy))) {
			c.header(name, value);
		}
	}
};

export default applySharedCache;
