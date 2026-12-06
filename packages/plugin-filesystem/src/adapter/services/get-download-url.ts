import { copy, LucidError } from "@lucidcms/core";
import { createSignedMediaUrl } from "@lucidcms/core/extension";
import type { MediaStorageAdapterServiceGetDownloadUrl } from "@lucidcms/core/types";
import { DOWNLOAD_PATH } from "../helpers.js";

/** Returns a download URL for the plugin's download route, signed with Lucid's signing key. */
const getDownloadUrl: MediaStorageAdapterServiceGetDownloadUrl = async (
	_context,
	props,
) => {
	try {
		return {
			url: createSignedMediaUrl({
				url: props.url,
				path: DOWNLOAD_PATH,
				key: props.key,
				signingKey: props.signingKey,
				query: {
					fileName: props.fileName ?? undefined,
					extension: props.extension ?? undefined,
				},
			}),
		};
	} catch (e) {
		if (e instanceof LucidError) throw e;
		throw new LucidError({
			message: copy("server:plugin.filesystem.media.download.url.sign.failed", {
				defaultMessage:
					e instanceof Error ? e.message : "Failed to sign download URL",
			}),
			status: 500,
		});
	}
};

export default getDownloadUrl;
