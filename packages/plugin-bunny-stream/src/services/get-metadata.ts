import type { MediaStorageAdapterServiceGetMeta } from "@lucidcms/core/types";
import { META_TAGS } from "../constants.js";
import type { PluginOptions } from "../types.js";
import getOriginalSize from "../utils/get-original-size.js";
import getVideo from "../utils/get-video.js";
import toMediaStatus from "../utils/to-media-status.js";
import { toVideoFiles } from "../utils/video-files.js";

/**
 * Reads a video's status, dimensions and files. The size is the original Bunny holds when it can
 * say, so Lucid can check it against the upload, or else the size Lucid tagged it with.
 */
export default (options: PluginOptions) => {
	const getMeta: MediaStorageAdapterServiceGetMeta = async (
		_context,
		props,
	) => {
		const [video, originalSize] = await Promise.all([
			getVideo(options, props.key),
			getOriginalSize(options, props.key),
		]);
		const tag = (property: string) =>
			video.metaTags?.find((metaTag) => metaTag.property === property)?.value;
		const taggedSize = Number(tag(META_TAGS.size));

		return {
			size:
				originalSize ??
				(Number.isSafeInteger(taggedSize) ? taggedSize : video.storageSize),
			mimeType: tag(META_TAGS.mimeType) ?? null,
			etag: null,
			status: toMediaStatus(video.status),
			width: video.width || null,
			height: video.height || null,
			duration: video.length || null,
			adapterData: toVideoFiles(video),
		};
	};

	return getMeta;
};
