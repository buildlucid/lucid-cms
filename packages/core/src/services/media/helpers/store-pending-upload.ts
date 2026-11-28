import { MediaAwaitingSyncRepository } from "../../../libs/repositories/index.js";
import { generateKey, getFileMetadata } from "../../../utils/media/index.js";
import type { ServiceFn } from "../../../utils/services/types.js";
import checkCanStoreMedia from "../checks/check-can-store-media.js";
import checkMediaStorageForType from "../checks/check-media-storage-for-type.js";
import deletePendingUpload from "./delete-pending-upload.js";
import { boundUploadBody, type normalizeUploadFile } from "./upload-file.js";

/**
 * Stores a file with the adapter for its type, under a claimable key that expires and is deleted
 * if unused. Returns the key the adapter stored it under.
 */
const storePendingUpload: ServiceFn<
	[
		{
			file: ReturnType<typeof normalizeUploadFile>;
			public: boolean;
			maxBytes?: number;
		},
	],
	{ key: string; adapterKey: string }
> = async (context, input) => {
	const metadata = await getFileMetadata({
		fileName: input.file.fileName,
		mimeType: input.file.mimeType || null,
	});
	if (metadata.error) return metadata;

	const storage = await checkMediaStorageForType(context, {
		type: metadata.data.type,
	});
	if (storage.error) return storage;

	const size = await checkCanStoreMedia(context, {
		size: input.file.size,
		type: metadata.data.type,
		maxBytes: input.maxBytes,
	});
	if (size.error) return size;

	const key = generateKey({ name: input.file.fileName });
	if (key.error) return key;

	const MediaAwaitingSync = new MediaAwaitingSyncRepository(context.db);
	const tracked = await MediaAwaitingSync.createSingle({
		data: {
			key: key.data,
			adapter_key: storage.data.key,
			public: input.public,
			timestamp: new Date().toISOString(),
		},
		validation: { enabled: true },
	});
	if (tracked.error) return tracked;

	//* a failed or thrown upload clears the pending key and anything partly stored
	let storedKey: string | undefined;
	try {
		const upload = await storage.data.upload(context, {
			key: key.data,
			body: boundUploadBody(input.file),
			size: input.file.size,
			mimeType: metadata.data.mimeType,
			extension: metadata.data.extension,
			type: metadata.data.type,
		});
		if (upload.error) return upload;
		storedKey = upload.data.key ?? key.data;

		//* the adapter named the file itself, so the pending row follows it
		if (storedKey !== key.data) {
			const renamed = await MediaAwaitingSync.updateSingle({
				where: [{ key: "key", operator: "=", value: key.data }],
				data: { key: storedKey },
				returning: ["key"],
				validation: { enabled: true },
			});
			if (renamed.error) {
				await storage.data.delete(context, { key: storedKey });
				storedKey = undefined;
				return renamed;
			}
		}

		return {
			error: undefined,
			data: { key: storedKey, adapterKey: storage.data.key },
		};
	} finally {
		if (storedKey === undefined) {
			await deletePendingUpload(context, {
				key: key.data,
				adapterKey: storage.data.key,
			});
		}
	}
};

export default storePendingUpload;
