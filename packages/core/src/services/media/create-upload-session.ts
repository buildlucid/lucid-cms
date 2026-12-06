import type { UploadSessionResponse } from "@lucidcms/types";
import constants from "../../constants/constants.js";
import { MediaUploadSessionsRepository } from "../../libs/repositories/index.js";
import { getBaseUrl } from "../../utils/helpers/index.js";
import { generateKey, getFileMetadata } from "../../utils/media/index.js";
import type { ServiceFn } from "../../utils/services/types.js";
import checkCanStoreMedia from "./checks/check-can-store-media.js";
import checkMediaStorageForType from "./checks/check-media-storage-for-type.js";

const createSessionId = () => {
	return globalThis.crypto.randomUUID();
};

const createUploadSession: ServiceFn<
	[
		{
			fileName: string;
			mimeType: string;
			size: number;
			public: boolean;
			userId: number;
		},
	],
	UploadSessionResponse
> = async (context, data) => {
	//* classified as server uploads are, so a file goes to the same adapter and limit either way
	const metadataRes = await getFileMetadata({
		mimeType: data.mimeType,
		fileName: data.fileName,
	});
	if (metadataRes.error) return metadataRes;
	const { type, mimeType, extension } = metadataRes.data;

	const storageRes = await checkMediaStorageForType(context, { type });
	if (storageRes.error) return storageRes;
	const storage = storageRes.data;

	const sizeRes = await checkCanStoreMedia(context, {
		size: data.size,
		type,
	});
	if (sizeRes.error) return sizeRes;

	const keyRes = generateKey({ name: data.fileName });
	if (keyRes.error) return keyRes;

	const sessionRes = await storage.createUploadSession(context, {
		key: keyRes.data,
		url: getBaseUrl(context),
		signingKey: context.config.secrets.signing,
		fileName: data.fileName,
		mimeType,
		extension,
		size: data.size,
	});
	if (sessionRes.error) {
		return {
			error: {
				type: "basic",
				message: sessionRes.error.message,
				status: sessionRes.error.status ?? 500,
				errors: {
					file: {
						code: "media_error",
						message: sessionRes.error.message,
					},
				},
			},
			data: undefined,
		};
	}
	const uploadKey = sessionRes.data.key;

	const MediaUploadSessions = new MediaUploadSessionsRepository(context.db);
	const sessionId = createSessionId();
	const now = new Date().toISOString();
	const expiresAt =
		("expiresAt" in sessionRes.data ? sessionRes.data.expiresAt : undefined) ??
		new Date(Date.now() + constants.uploadSessionExpiration).toISOString();

	const adapterUploadId =
		sessionRes.data.protocol === "multipart-parts"
			? sessionRes.data.uploadId
			: sessionRes.data.protocol === "tus"
				? (sessionRes.data.uploadId ?? null)
				: null;
	const clientData =
		sessionRes.data.protocol === "http"
			? { request: sessionRes.data.request }
			: sessionRes.data.protocol === "tus"
				? {
						endpoint: sessionRes.data.endpoint,
						headers: sessionRes.data.headers ?? {},
						metadata: sessionRes.data.metadata,
					}
				: null;

	const createRes = await MediaUploadSessions.createSingle({
		data: {
			session_id: sessionId,
			key: uploadKey,
			adapter_key: storage.key,
			adapter_upload_id: adapterUploadId,
			public: data.public,
			protocol: sessionRes.data.protocol,
			client_data: clientData,
			status: "active",
			file_name: data.fileName,
			mime_type: mimeType,
			file_extension: extension,
			file_size: data.size,
			part_size:
				sessionRes.data.protocol === "multipart-parts"
					? sessionRes.data.partSize
					: null,
			created_by: data.userId,
			created_at: now,
			updated_at: now,
			expires_at: expiresAt,
		},
		returning: ["session_id"],
		validation: {
			enabled: true,
		},
	});
	//* the adapter may have made the file already, such as a provider's video, which nothing else would clean up
	if (createRes.error) {
		await storage.delete(context, { key: uploadKey });
		return createRes;
	}

	if (sessionRes.data.protocol === "http") {
		return {
			error: undefined,
			data: {
				protocol: "http",
				key: uploadKey,
				sessionId,
				expiresAt,
				request: sessionRes.data.request,
			},
		};
	}

	if (sessionRes.data.protocol === "tus") {
		return {
			error: undefined,
			data: {
				protocol: "tus",
				key: uploadKey,
				sessionId,
				expiresAt,
				endpoint: sessionRes.data.endpoint,
				headers: sessionRes.data.headers ?? {},
				metadata: sessionRes.data.metadata,
			},
		};
	}

	return {
		error: undefined,
		data: {
			protocol: "multipart-parts",
			key: uploadKey,
			sessionId,
			partSize: sessionRes.data.partSize,
			expiresAt,
			uploadedParts: sessionRes.data.uploadedParts,
		},
	};
};

export default createUploadSession;
