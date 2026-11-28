import type { MediaStorageAdapterInstance } from "@lucidcms/core/types";
import { ADAPTER_KEY } from "./constants.js";
import redirect from "./delivery/redirect.js";
import resolveVideo from "./delivery/resolve-video.js";
import completeUploadSession from "./services/complete-upload-session.js";
import createUploadSession from "./services/create-upload-session.js";
import deleteMultiple from "./services/delete-multiple.js";
import deleteSingle from "./services/delete-single.js";
import getDownloadUrl from "./services/get-download-url.js";
import getMetadata from "./services/get-metadata.js";
import stream from "./services/stream.js";
import uploadSingle from "./services/upload-single.js";
import type { PluginOptions } from "./types.js";

/**
 * Stores videos in a Bunny Stream library, which encodes them for streaming and delivers them
 * itself. Add it to media.storageAdapters when configuring storage directly.
 */
const bunnyStreamStorageAdapter = (
	options: PluginOptions,
): MediaStorageAdapterInstance<PluginOptions> => ({
	type: "media-storage-adapter",
	key: ADAPTER_KEY,
	types: ["video"],
	createUploadSession: createUploadSession(options),
	completeUploadSession: completeUploadSession(options),
	getDownloadUrl: getDownloadUrl(options),
	getMeta: getMetadata(options),
	stream: stream(options),
	upload: uploadSingle(options),
	delete: deleteSingle(options),
	deleteMultiple: deleteMultiple(options),
	delivery: {
		//* Lucid serves the video's own URL, redirecting it to Bunny once access is checked
		resolveFile: () => ({ type: "lucid" }),
		resolveVideo,
		redirect: redirect(options),
	},
	getOptions: () => options,
});

export default bunnyStreamStorageAdapter;
