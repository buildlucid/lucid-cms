import type { PluginOptions } from "../types.js";
import libraryRequest from "./library-request.js";

/**
 * Reads how many bytes of original file Bunny holds for a video, which checks what was actually
 * uploaded. Null when Bunny can't say, such as once an original it doesn't keep is encoded.
 */
const getOriginalSize = async (options: PluginOptions, videoId: string) => {
	const response = await libraryRequest(
		options,
		`/videos/${encodeURIComponent(videoId)}/storage`,
	).catch(() => undefined);
	if (!response) return null;

	const body = (await response.json().catch(() => null)) as {
		data?: { originals?: number } | null;
	} | null;
	const originals = body?.data?.originals;
	return typeof originals === "number" && originals > 0 ? originals : null;
};

export default getOriginalSize;
