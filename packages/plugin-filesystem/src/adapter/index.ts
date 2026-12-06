import type {
	FilesystemStorageAdapterOptions,
	MediaStorageAdapter,
} from "@lucidcms/core/types";
import { ADAPTER_KEY } from "../constants.js";
import createUploadSession from "./services/create-upload-session.js";
import deleteMultiple from "./services/delete-multiple.js";
import deleteSingle from "./services/delete-single.js";
import getDownloadUrl from "./services/get-download-url.js";
import getMetadata from "./services/get-metadata.js";
import stream from "./services/stream.js";
import uploadSingle from "./services/upload-single.js";

/** Creates local media storage. Use `filesystem()` to also register HTTP upload and download routes. */
const filesystemStorageAdapter: MediaStorageAdapter<
	FilesystemStorageAdapterOptions
> = (options) => {
	return {
		type: "media-storage-adapter",
		key: ADAPTER_KEY,
		local: true,
		createUploadSession,
		getDownloadUrl,
		getMeta: getMetadata(options),
		stream: stream(options),
		upload: uploadSingle(options),
		delete: deleteSingle(options),
		deleteMultiple: deleteMultiple(options),
		getOptions: () => options,
	};
};

export default filesystemStorageAdapter;
