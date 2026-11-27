import constants from "../../../constants/constants.js";
import type { LucidHonoContext } from "../../../types/hono.js";
import type { SharedCachePolicy } from "../../runtime/types.js";

/** Per-request headers that must not be replayed from cache. */
const REQUEST_HEADERS = [
	constants.headers.requestId,
	"RateLimit-Limit",
	"RateLimit-Remaining",
	"RateLimit-Reset",
];

/** Applies the shared cache policy before sending the body. */
const applySharedCache = (c: LucidHonoContext, policy: SharedCachePolicy) => {
	const sharedCache = c.get("runtimeContext").sharedCache;
	if (!sharedCache) return;

	c.set("sharedCachePolicy", policy);
	for (const name of REQUEST_HEADERS) c.header(name, undefined);
	for (const [name, value] of Object.entries(sharedCache.headers(policy))) {
		c.header(name, value);
	}
};

export default applySharedCache;
