import type { MediaDeliveryRedirect } from "@lucidcms/core/types";
import { SOURCE_NAMES } from "../constants.js";
import type { PluginOptions } from "../types.js";
import cdnUrl from "../utils/cdn-url.js";
import {
	mp4Heights,
	mp4Path,
	readablePath,
	readVideoFiles,
} from "../utils/video-files.js";

/**
 * Sends allowed CDN requests to signed URLs on the library's CDN. The file itself is a whole
 * video, its original or else its largest MP4, and never its playlist; without either Lucid
 * answers 404.
 */
export default (options: PluginOptions) => {
	const redirect: MediaDeliveryRedirect = (_context, { file, source }) => {
		const files = readVideoFiles(file.storage.adapterData);
		const playlist = `/${file.key}/playlist.m3u8`;

		if (source === undefined) {
			const path = readablePath(options, file.key, files);
			return path ? cdnUrl(options, path) : null;
		}
		if (source === SOURCE_NAMES.hls) {
			return cdnUrl(options, playlist, { directory: true });
		}

		const height = source.startsWith(SOURCE_NAMES.mp4)
			? Number(source.slice(SOURCE_NAMES.mp4.length))
			: Number.NaN;
		return mp4Heights(files).includes(height)
			? cdnUrl(options, mp4Path(file.key, height))
			: null;
	};

	return redirect;
};
