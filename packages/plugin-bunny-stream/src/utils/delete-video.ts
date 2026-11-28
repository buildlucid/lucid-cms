import { LucidError } from "@lucidcms/core";
import type { PluginOptions } from "../types.js";
import libraryRequest from "./library-request.js";

/** Deletes a video, succeeding when it's already gone so cleanup can be retried. */
const deleteVideo = async (options: PluginOptions, videoId: string) => {
	try {
		await libraryRequest(options, `/videos/${encodeURIComponent(videoId)}`, {
			method: "DELETE",
		});
	} catch (error) {
		if (error instanceof LucidError && error.error.status === 404) return;
		throw error;
	}
};

export default deleteVideo;
