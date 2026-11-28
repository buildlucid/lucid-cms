import type { MediaStorageAdapterServiceDeleteSingle } from "@lucidcms/core/types";
import type { PluginOptions } from "../types.js";
import deleteVideo from "../utils/delete-video.js";

/** Deletes a video, succeeding when it's already gone. */
export default (options: PluginOptions) => {
	const deleteSingle: MediaStorageAdapterServiceDeleteSingle = async (
		_context,
		props,
	) => {
		await deleteVideo(options, props.key);
		return undefined;
	};

	return deleteSingle;
};
