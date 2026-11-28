import type { ResolvedLucidConfig } from "../../types/config.js";
import type { MediaType } from "../../types/response.js";

/** The largest upload allowed for a media type: its own limit, or else the general one. */
const getUploadLimit = (
	config: { media: Pick<ResolvedLucidConfig["media"], "limits"> },
	type: MediaType,
) =>
	config.media.limits.uploadBytesByType[type] ??
	config.media.limits.uploadBytes;

export default getUploadLimit;
