import type { MediaAdapterData } from "@lucidcms/core/types";
import { MAX_MP4_HEIGHT } from "../constants.js";
import type { BunnyVideo, PluginOptions, VideoFiles } from "../types.js";

/** Picks what Lucid keeps about a video's files from Bunny's video details. */
export const toVideoFiles = (video: BunnyVideo): VideoFiles => ({
	resolutions: (video.availableResolutions ?? "")
		.split(",")
		.map((resolution) => Number.parseInt(resolution, 10))
		.filter((height) => Number.isInteger(height) && height > 0)
		.toSorted((a, b) => b - a),
	//* Bunny can leave these out, and saved data has no room for undefined
	mp4: video.hasMP4Fallback === true,
	original: video.hasOriginal === true,
});

/** Reads the video files saved with a media item, treating anything unexpected as absent. */
export const readVideoFiles = (data: MediaAdapterData | null): VideoFiles => {
	const resolutions = Array.isArray(data?.resolutions)
		? data.resolutions.filter(
				(height): height is number => typeof height === "number",
			)
		: [];
	return {
		resolutions,
		mp4: data?.mp4 === true,
		original: data?.original === true,
	};
};

/**
 * The MP4 fallback heights Bunny makes, largest first: those up to 1080p, or the smallest
 * resolution when every one is larger.
 */
export const mp4Heights = (files: VideoFiles) => {
	if (!files.mp4) return [];
	const heights = files.resolutions.filter(
		(height) => height <= MAX_MP4_HEIGHT,
	);
	const smallest = files.resolutions.at(-1);
	return heights.length > 0 || smallest === undefined ? heights : [smallest];
};

/** The path of a video's MP4 fallback at this height. */
export const mp4Path = (videoId: string, height: number) =>
	`/${videoId}/play_${height}p.mp4`;

/** The path of the uploaded file itself, when the library keeps and exposes originals. */
export const originalPath = (
	options: Pick<PluginOptions, "originals">,
	videoId: string,
	files: VideoFiles,
) => (options.originals && files.original ? `/${videoId}/original` : null);

/**
 * The path of a whole file to download or play: the original, or else the largest MP4 fallback.
 * Null while there's neither.
 */
export const readablePath = (
	options: Pick<PluginOptions, "originals">,
	videoId: string,
	files: VideoFiles,
) => {
	const original = originalPath(options, videoId, files);
	if (original) return original;
	const height = mp4Heights(files)[0];
	return height === undefined ? null : mp4Path(videoId, height);
};
