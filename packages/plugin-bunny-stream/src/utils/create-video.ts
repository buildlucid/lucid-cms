import { META_TAGS } from "../constants.js";
import type { PluginOptions } from "../types.js";
import discardVideo from "./discard-video.js";
import libraryRequest from "./library-request.js";

/**
 * Creates an empty video ready for its upload, tagged with the size and type Lucid checked, as
 * Bunny doesn't report the uploaded file's own size. Returns the video ID.
 */
const createVideo = async (
	options: PluginOptions,
	props: { title: string; size: number; mimeType: string },
) => {
	const created = await libraryRequest(options, "/videos", {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify({ title: props.title }),
	});
	const { guid } = (await created.json()) as { guid: string };

	try {
		await libraryRequest(options, `/videos/${encodeURIComponent(guid)}`, {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify({
				metaTags: [
					{ property: META_TAGS.size, value: String(props.size) },
					{ property: META_TAGS.mimeType, value: props.mimeType },
				],
			}),
		});
	} catch (error) {
		//* a video Lucid can't describe is never used, so it doesn't stay behind
		await discardVideo(options, guid);
		throw error;
	}

	return guid;
};

export default createVideo;
