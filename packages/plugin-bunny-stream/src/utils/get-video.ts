import type { BunnyVideo, PluginOptions } from "../types.js";
import libraryRequest from "./library-request.js";

/** Reads a video from the library. A missing video throws a LucidError with status 404. */
const getVideo = async (options: PluginOptions, videoId: string) => {
	const response = await libraryRequest(
		options,
		`/videos/${encodeURIComponent(videoId)}`,
	);
	return (await response.json()) as BunnyVideo;
};

export default getVideo;
