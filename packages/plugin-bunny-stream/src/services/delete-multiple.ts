import type { MediaStorageAdapterServiceDeleteMultiple } from "@lucidcms/core/types";
import type { PluginOptions } from "../types.js";
import deleteVideo from "../utils/delete-video.js";

/** Deletes each video, as the library API removes one at a time. */
export default (options: PluginOptions) => {
	const deleteMultiple: MediaStorageAdapterServiceDeleteMultiple = async (
		_context,
		props,
	) => {
		await Promise.all(props.keys.map((key) => deleteVideo(options, key)));
		return undefined;
	};

	return deleteMultiple;
};
