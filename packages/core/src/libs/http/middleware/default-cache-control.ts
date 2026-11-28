import { createMiddleware } from "hono/factory";
import constants from "../../../constants/constants.js";

/**
 * Sends `Cache-Control: private, no-store` on responses that don't set their own, so a CDN or proxy
 * in front of Lucid never keeps a response meant for one visitor, such as a signed-in API answer.
 * Responses that may be shared set their own, such as public media and built files.
 */
const defaultCacheControl = createMiddleware(async (c, next) => {
	await next();
	if (!c.res.headers.has("Cache-Control")) {
		c.header("Cache-Control", constants.defaultCacheControl);
	}
});

export default defaultCacheControl;
