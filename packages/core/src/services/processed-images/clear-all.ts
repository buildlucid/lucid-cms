import cacheKeys from "../../libs/kv/cache-keys.js";
import { ProcessedImagesRepository } from "../../libs/repositories/index.js";
import purgeSharedCache from "../../libs/runtime/purge-shared-cache.js";
import type { ServiceFn } from "../../utils/services/types.js";
import adjustStorageUsage from "../media/adjust-storage-usage.js";
import checkHasMediaStorage from "../media/checks/check-has-media-storage.js";
import deleteFilesAfterCommit from "../media/helpers/delete-files-after-commit.js";

// TODO: push this to a queue
const clearAll: ServiceFn<[], undefined> = async (context) => {
	const mediaStorageRes = await checkHasMediaStorage(context);
	if (mediaStorageRes.error) return mediaStorageRes;

	const ProcessedImages = new ProcessedImagesRepository(context.db);
	//* frees exactly what it deletes, including variants recorded while it ran
	const clearedRes = await ProcessedImages.deleteMultiple({
		returning: ["key", "file_size"],
		where: [],
		validation: {
			enabled: true,
		},
	});
	if (clearedRes.error) return clearedRes;

	await deleteFilesAfterCommit(
		context,
		clearedRes.data.map((i) => i.key),
	);
	//* Purge after file deletion to prevent refills, even if only the cache held variants.
	await purgeSharedCache(context, [cacheKeys.http.tags.contentMedia]);

	if (clearedRes.data.length === 0) {
		return {
			error: undefined,
			data: undefined,
		};
	}

	const updateStorageRes = await adjustStorageUsage(context, {
		delta: -clearedRes.data.reduce(
			(total, image) => total + image.file_size,
			0,
		),
		min: 0,
	});
	if (updateStorageRes.error) return updateStorageRes;

	return {
		error: undefined,
		data: undefined,
	};
};

export default clearAll;
