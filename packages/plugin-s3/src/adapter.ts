import type { MediaStorageAdapter } from "@lucidcms/core/types";
import createAwsClient from "./clients/aws-client.js";
import { ADAPTER_KEY } from "./constants.js";
import deleteMultiple from "./services/delete-multiple.js";
import deleteSingle from "./services/delete-single.js";
import getDownloadUrl from "./services/get-download-url.js";
import getMetadata from "./services/get-metadata.js";
import stream from "./services/stream.js";
import { abortUploadSession } from "./services/upload-session/abort-upload-session.js";
import { completeUploadSession } from "./services/upload-session/complete-upload-session.js";
import { createUploadSession } from "./services/upload-session/create-upload-session.js";
import { getUploadPartUrls } from "./services/upload-session/get-upload-part-urls.js";
import { listUploadParts } from "./services/upload-session/list-upload-parts.js";
import uploadSingle from "./services/upload-single.js";
import type { PluginOptions } from "./types/types.js";

/** Creates an S3-compatible media storage adapter. Add it to media.storageAdapters when configuring storage directly. */
const s3StorageAdapter: MediaStorageAdapter<PluginOptions> = (options) => {
	const client = createAwsClient(options);

	return {
		type: "media-storage-adapter",
		key: ADAPTER_KEY,
		createUploadSession: createUploadSession(client, options),
		getUploadPartUrls: getUploadPartUrls(client, options),
		listUploadParts: listUploadParts(client, options),
		completeUploadSession: completeUploadSession(client, options),
		abortUploadSession: abortUploadSession(client, options),
		getDownloadUrl: getDownloadUrl(client, options),
		getMeta: getMetadata(client, options),
		stream: stream(client, options),
		upload: uploadSingle(client, options),
		delete: deleteSingle(client, options),
		deleteMultiple: deleteMultiple(client, options),
		getOptions: () => options,
	};
};

export default s3StorageAdapter;
