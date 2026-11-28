import { toWebReadable } from "@lucidcms/core/extension";
import type { MediaStorageAdapterServiceUploadSingle } from "@lucidcms/core/types";
import type { PluginOptions } from "../types.js";
import createVideo from "../utils/create-video.js";
import discardVideo from "../utils/discard-video.js";
import libraryRequest from "../utils/library-request.js";

/** Creates a video and sends its bytes from the server, returning the video ID as its key. */
export default (options: PluginOptions) => {
	const upload: MediaStorageAdapterServiceUploadSingle = async (
		_context,
		props,
	) => {
		const videoId = await createVideo(options, {
			title: props.key,
			size: props.size,
			mimeType: props.mimeType,
		});

		try {
			await libraryRequest(options, `/videos/${encodeURIComponent(videoId)}`, {
				method: "PUT",
				headers: {
					"content-type": "application/octet-stream",
					"content-length": String(props.size),
				},
				body:
					props.body instanceof Uint8Array
						? new Uint8Array(props.body)
						: toWebReadable(props.body),
				duplex: "half",
			});
		} catch (error) {
			await discardVideo(options, videoId);
			throw error;
		}

		return { key: videoId };
	};

	return upload;
};
