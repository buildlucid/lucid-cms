import { copy, LucidError } from "@lucidcms/core";
import type { MediaStorageAdapterServiceCompleteUploadSession } from "@lucidcms/core/types";
import { VIDEO_STATUS } from "../constants.js";
import type { PluginOptions } from "../types.js";
import getVideo from "../utils/get-video.js";

/**
 * Returns 409 until Bunny registers the completed TUS upload so the admin can retry.
 */
export default (options: PluginOptions) => {
	const completeUploadSession: MediaStorageAdapterServiceCompleteUploadSession =
		async (_context, props) => {
			const video = await getVideo(options, props.key);
			if (video.status === VIDEO_STATUS.created) {
				throw new LucidError({
					status: 409,
					message: copy("server:plugin.bunny.stream.upload.unfinished"),
				});
			}
			if (video.status === VIDEO_STATUS.uploadFailed) {
				throw new LucidError({
					status: 400,
					message: copy("server:plugin.bunny.stream.upload.failed"),
				});
			}
			return {};
		};

	return completeUploadSession;
};
