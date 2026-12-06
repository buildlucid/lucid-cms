import type { MediaDeliveryResolveVideo } from "@lucidcms/core/types";
import { SOURCE_NAMES } from "../constants.js";
import { mp4Heights, readVideoFiles } from "../utils/video-files.js";

export const HLS_MIME_TYPE = "application/vnd.apple.mpegurl";

/**
 * Gives a video's HLS playlist and MP4 fallbacks. Each goes through Lucid, which checks
 * the video can be seen and redirects to a signed URL, as signed URLs expire.
 */
const resolveVideo: MediaDeliveryResolveVideo = (_context, { file }) => {
	const files = readVideoFiles(file.storage.adapterData);

	return {
		sources: [
			{ source: SOURCE_NAMES.hls, mimeType: HLS_MIME_TYPE, kind: "hls" },
			...mp4Heights(files).map((height) => ({
				source: `${SOURCE_NAMES.mp4}${height}`,
				mimeType: "video/mp4",
				kind: "progressive" as const,
			})),
		],
	};
};

export default resolveVideo;
