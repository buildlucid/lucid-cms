import type { MediaStatus } from "@lucidcms/core/types";
import { VIDEO_STATUS } from "../constants.js";

/**
 * Maps a Bunny Stream API video status to Lucid's. A just-in-time playlist already plays, so it
 * counts as ready.
 */
const toMediaStatus = (status: number): MediaStatus => {
	if (
		status === VIDEO_STATUS.finished ||
		status === VIDEO_STATUS.playlistReady
	) {
		return "ready";
	}
	if (
		status === VIDEO_STATUS.encodeFailed ||
		status === VIDEO_STATUS.uploadFailed
	) {
		return "failed";
	}
	return "processing";
};

export default toMediaStatus;
