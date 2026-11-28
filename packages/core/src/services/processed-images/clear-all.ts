import cacheKeys from "../../libs/kv/cache-keys.js";
import { ProcessedImagesRepository } from "../../libs/repositories/index.js";
import purgeSharedCache from "../../libs/runtime/purge-shared-cache.js";
import type { ServiceFn } from "../../utils/services/types.js";
import adjustStorageUsage from "../media/adjust-storage-usage.js";
import deleteFilesAfterCommit from "../media/helpers/delete-files-after-commit.js";

// TODO: push this to a queue
const clearAll: ServiceFn<[], undefined> = async (context) => {
	if (context.mediaStorage.length === 0) {
		return { error: undefined, data: undefined };
	}

	const ProcessedImages = new ProcessedImagesRepository(context.db);
	//* frees exactly what it deletes, including variants recorded while it ran, and leaves those
	//* an unconfigured adapter holds, whose records are the only way to find their files
	const clearedRes = await ProcessedImages.deleteMultiple({
		returning: ["key", "storage_adapter_key", "file_size"],
		where: [
			{
				key: "storage_adapter_key",
				operator: "in",
				value: context.mediaStorage.map((adapter) => adapter.key),
			},
		],
		validation: {
			enabled: true,
		},
	});
	if (clearedRes.error) return clearedRes;

	await deleteFilesAfterCommit(
		context,
		clearedRes.data.map((image) => ({
			key: image.key,
			adapterKey: image.storage_adapter_key,
		})),
	);
	//* Purge after file deletion to prevent refills, even if only the cache held variants.
	await purgeSharedCache(context, [cacheKeys.sharedCache.media]);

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
