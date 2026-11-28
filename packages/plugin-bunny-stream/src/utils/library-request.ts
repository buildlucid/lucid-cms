import { copy, LucidError } from "@lucidcms/core";
import { API_URL } from "../constants.js";
import type { PluginOptions } from "../types.js";

/**
 * Preserves a 404 in LucidError so callers can distinguish a missing video from an outage.
 * Node needs duplex for streamed request bodies.
 */
const libraryRequest = async (
	options: Pick<PluginOptions, "libraryId" | "apiKey">,
	path: string,
	init: RequestInit & { duplex?: "half" } = {},
) => {
	const response = await fetch(
		`${API_URL}/library/${encodeURIComponent(options.libraryId)}${path}`,
		{
			...init,
			headers: {
				AccessKey: options.apiKey,
				accept: "application/json",
				...init.headers,
			},
		},
	);
	if (!response.ok) {
		throw new LucidError({
			status: response.status === 404 ? 404 : undefined,
			message: copy("server:plugin.bunny.stream.api.failed", {
				data: { status: response.status, statusText: response.statusText },
			}),
		});
	}
	return response;
};

export default libraryRequest;
