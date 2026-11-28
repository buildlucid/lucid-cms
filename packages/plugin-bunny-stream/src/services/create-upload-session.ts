import crypto from "node:crypto";
import type { MediaStorageAdapterServiceCreateUploadSession } from "@lucidcms/core/types";
import { TUS_ENDPOINT, UPLOAD_EXPIRY_SECONDS } from "../constants.js";
import type { PluginOptions } from "../types.js";
import createVideo from "../utils/create-video.js";

/**
 * Creates the video, then returns a TUS session the browser uploads to directly, signed with
 * `SHA256(libraryId + apiKey + expires + videoId)` so the API key never leaves the server.
 */
export default (options: PluginOptions) => {
	const createUploadSession: MediaStorageAdapterServiceCreateUploadSession =
		async (_context, props) => {
			const videoId = await createVideo(options, {
				title: props.fileName,
				size: props.size,
				mimeType: props.mimeType,
			});
			const expires = Math.floor(Date.now() / 1000) + UPLOAD_EXPIRY_SECONDS;

			return {
				protocol: "tus",
				key: videoId,
				uploadId: videoId,
				endpoint: TUS_ENDPOINT,
				headers: {
					AuthorizationSignature: crypto
						.createHash("sha256")
						.update(`${options.libraryId}${options.apiKey}${expires}${videoId}`)
						.digest("hex"),
					AuthorizationExpire: String(expires),
					VideoId: videoId,
					LibraryId: options.libraryId,
				},
				metadata: { filetype: props.mimeType, title: props.fileName },
				expiresAt: new Date(expires * 1000).toISOString(),
			};
		};

	return createUploadSession;
};
