import { copy, LucidError } from "@lucidcms/core";
import type { MediaStorageAdapterServiceStream } from "@lucidcms/core/types";
import type { PluginOptions } from "../types.js";
import cdnUrl from "../utils/cdn-url.js";
import getVideo from "../utils/get-video.js";
import { originalPath, toVideoFiles } from "../utils/video-files.js";

/**
 * Reads a video's original from the library's CDN, honouring byte ranges. Only the original is
 * read, as an MP4 rendition isn't the uploaded file Lucid checks and exports. A video without one
 * answers 404.
 */
export default (options: PluginOptions) => {
	const stream: MediaStorageAdapterServiceStream = async (
		_context,
		{ key, range, ifNoneMatch },
	) => {
		const video = await getVideo(options, key);
		const path = originalPath(options, key, toVideoFiles(video));
		if (!path) {
			throw new LucidError({
				status: 404,
				message: copy("server:plugin.bunny.stream.video.unavailable"),
			});
		}

		const headers: Record<string, string> = {};
		if (range) {
			headers.Range = `bytes=${range.start}-${range.end ?? ""}`;
		}
		if (ifNoneMatch) headers["If-None-Match"] = ifNoneMatch;

		const result = await fetch(cdnUrl(options, path), { headers });
		if (result.status === 304) {
			return {
				contentLength: undefined,
				contentType: undefined,
				body: new Uint8Array(),
				etag: result.headers.get("etag"),
				notModified: true,
			};
		}
		if (!result.ok || !result.body) {
			throw new LucidError({
				status:
					result.status === 404 || result.status === 416
						? result.status
						: undefined,
				message: copy("server:plugin.bunny.stream.api.failed", {
					data: { status: result.status, statusText: result.statusText },
				}),
			});
		}

		const lengthHeader = result.headers.get("content-length");
		const contentLength = lengthHeader ? Number(lengthHeader) : undefined;
		const contentRange = result.headers
			.get("content-range")
			?.match(/bytes (\d+)-(\d+)\/(\d+)/);

		return {
			contentLength,
			contentType: result.headers.get("content-type") ?? undefined,
			body: result.body,
			etag: result.headers.get("etag"),
			isPartialContent: Boolean(contentRange),
			totalSize: contentRange ? Number(contentRange[3]) : contentLength,
			range: contentRange
				? { start: Number(contentRange[1]), end: Number(contentRange[2]) }
				: undefined,
		};
	};

	return stream;
};
