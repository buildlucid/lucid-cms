import { logger } from "@lucidcms/core";
import { PLUGIN_KEY } from "../constants.js";
import type { PluginOptions } from "../types.js";
import deleteVideo from "./delete-video.js";

/** Deletes a video Lucid won't use, such as one whose upload failed, logging rather than throwing when it can't. */
const discardVideo = async (options: PluginOptions, videoId: string) => {
	await deleteVideo(options, videoId).catch((error: unknown) => {
		logger.warn({
			message: "A Bunny Stream video Lucid no longer needs wasn't deleted",
			owner: PLUGIN_KEY,
			data: { videoId },
			error,
		});
	});
};

export default discardVideo;
