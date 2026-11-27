import {
	getSharedCacheMark,
	SHARED_CACHE_MARK_HEADER,
} from "./shared-cache-mark.js";

const CDN_CACHE_CONTROL = "Cloudflare-CDN-Cache-Control";

/** Honours private or no-store headers on replacement responses. */
const forbidsSharing = (headers: Headers) =>
	/\b(?:private|no-store)\b/i.test(headers.get("Cache-Control") ?? "");

/**
 * Removes the internal cache mark from GET and HEAD responses. Sends no-store to Workers Cache
 * unless the mark is valid and Cache-Control permits sharing.
 */
const keepOutOfSharedCache = (
	request: Request,
	response: Response,
): Response => {
	if (request.method !== "GET" && request.method !== "HEAD") return response;
	if (response.status === 101) return response;

	const shareable =
		response.headers.get(SHARED_CACHE_MARK_HEADER) === getSharedCacheMark() &&
		!forbidsSharing(response.headers);
	const update = (headers: Headers) => {
		headers.delete(SHARED_CACHE_MARK_HEADER);
		if (!shareable) headers.set(CDN_CACHE_CONTROL, "no-store");
	};

	try {
		update(response.headers);
		return response;
	} catch {
		//* a response from `fetch` or `Response.redirect` has immutable headers
		const copy = new Response(response.body, response);
		update(copy.headers);
		return copy;
	}
};

export default keepOutOfSharedCache;
