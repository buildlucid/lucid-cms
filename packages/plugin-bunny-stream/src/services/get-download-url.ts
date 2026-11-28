import { copy, LucidError } from "@lucidcms/core";
import type { MediaStorageAdapterServiceGetDownloadUrl } from "@lucidcms/core/types";
import type { PluginOptions } from "../types.js";
import cdnUrl from "../utils/cdn-url.js";
import getVideo from "../utils/get-video.js";
import { readablePath, toVideoFiles } from "../utils/video-files.js";

/** Returns a signed CDN URL for the video's original or largest MP4 fallback. */
export default (options: PluginOptions) => {
	const getDownloadUrl: MediaStorageAdapterServiceGetDownloadUrl = async (
		_context,
		props,
	) => {
		const video = await getVideo(options, props.key);
		const path = readablePath(options, props.key, toVideoFiles(video));
		if (!path) {
			throw new LucidError({
				status: 404,
				message: copy("server:plugin.bunny.stream.video.unavailable"),
			});
		}

		return { url: cdnUrl(options, path) };
	};

	return getDownloadUrl;
};
