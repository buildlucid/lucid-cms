import { withResponseCleanup } from "@lucidcms/core/runtime";
import { defineMiddleware } from "astro/middleware";
import {
	destroyRequestInvocation,
	finishRequestInvocation,
	hasRequestInvocation,
} from "./request-invocation.js";

/** Astro's Cloudflare context keeps cleanup running after disconnect via `waitUntil`. */
type CloudflareLocals = {
	cfContext?: { waitUntil(promise: Promise<unknown>): void };
};

/**
 * Cleans up the Lucid invocation when the response finishes, the client disconnects or handling
 * throws.
 */
export const onRequest = defineMiddleware(async (context, next) => {
	try {
		const response = await next();

		// Streaming HTML can still start an invocation from a nested component.
		const contentType = response.headers.get("content-type") ?? "";
		const page =
			contentType.startsWith("text/html") &&
			!response.headers.has("content-encoding");
		if (!page && !hasRequestInvocation(context.locals)) return response;

		const { cfContext } = context.locals as CloudflareLocals;
		return withResponseCleanup(
			response,
			// A response without a body may still be replaced by Astro's error page, which shares the locals.
			() =>
				response.body
					? finishRequestInvocation(context.locals)
					: destroyRequestInvocation(context.locals),
			{
				signal: context.request.signal,
				waitUntil: cfContext && ((promise) => cfContext.waitUntil(promise)),
			},
		);
	} catch (error) {
		// Astro may still render an error page for this request, so it isn't marked finished.
		await destroyRequestInvocation(context.locals);
		throw error;
	}
});
