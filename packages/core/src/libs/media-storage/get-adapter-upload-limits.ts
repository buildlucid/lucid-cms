import { mediaTypeSchema } from "../../schemas/media.js";
import type { ResolvedLucidConfig } from "../../types/config.js";
import type { MediaType } from "../../types/response.js";
import getUploadLimit from "../../utils/media/get-upload-limit.js";
import selectMediaStorageAdapter from "./select-adapter.js";
import type { MediaStorageAdapterInstance } from "./types.js";

/**
 * Returns upload limits for the media types this adapter would receive.
 * Only instantiated adapters participate in this pre-start check.
 */
const getAdapterUploadLimits = (
	config: {
		media: Pick<ResolvedLucidConfig["media"], "storageAdapters" | "limits">;
	},
	adapterKey: string,
): Array<{ type: MediaType; bytes: number }> => {
	const adapters = config.media.storageAdapters.filter(
		(adapter): adapter is MediaStorageAdapterInstance =>
			typeof adapter === "object" && !(adapter instanceof Promise),
	);

	return mediaTypeSchema.options
		.filter(
			(type) => selectMediaStorageAdapter(adapters, type)?.key === adapterKey,
		)
		.map((type) => ({ type, bytes: getUploadLimit(config, type) }));
};

export default getAdapterUploadLimits;
