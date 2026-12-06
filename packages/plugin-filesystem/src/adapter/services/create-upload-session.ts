import { copy, LucidError } from "@lucidcms/core";
import { createSignedMediaUrl } from "@lucidcms/core/extension";
import type { MediaStorageAdapterServiceCreateUploadSession } from "@lucidcms/core/types";
import { UPLOAD_PATH } from "../helpers.js";

/** Returns an upload URL for the plugin's upload route, signed with Lucid's signing key. */
const createUploadSession: MediaStorageAdapterServiceCreateUploadSession =
	async (_context, props) => {
		try {
			return {
				protocol: "http",
				key: props.key,
				request: {
					url: createSignedMediaUrl({
						url: props.url,
						path: UPLOAD_PATH,
						key: props.key,
						signingKey: props.signingKey,
						query: {
							mimeType: props.mimeType,
							extension: props.extension,
							size: props.size,
						},
					}),
					method: "PUT",
					body: { type: "raw" },
				},
			};
		} catch (e) {
			if (e instanceof LucidError) throw e;
			const error = e as Error;
			throw new LucidError({
				message: copy(
					"server:plugin.filesystem.media.upload.sessions.create.failed",
					{
						defaultMessage: error.message,
					},
				),
				status: 500,
			});
		}
	};

export default createUploadSession;
