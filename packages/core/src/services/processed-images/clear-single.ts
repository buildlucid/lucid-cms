import cacheKeys from "../../libs/kv/cache-keys.js";
import {
	MediaRepository,
	ProcessedImagesRepository,
} from "../../libs/repositories/index.js";
import purgeSharedCache from "../../libs/runtime/purge-shared-cache.js";
import type { ServiceFn } from "../../utils/services/types.js";
import adjustStorageUsage from "../media/adjust-storage-usage.js";
import checkHasMediaStorage from "../media/checks/check-has-media-storage.js";
import deleteFilesAfterCommit from "../media/helpers/delete-files-after-commit.js";

// TODO: push this to a queue
const clearSingle: ServiceFn<
	[
		{
			id?: number;
			key?: string;
		},
	],
	undefined
> = async (context, data) => {
	const mediaStorageRes = await checkHasMediaStorage(context);
	if (mediaStorageRes.error) return mediaStorageRes;
	if (!data.key && data.id === undefined) {
		return {
			error: {
				type: "basic",
				status: 400,
			},
			data: undefined,
		};
	}

	const ProcessedImages = new ProcessedImagesRepository(context.db);
	let mediaKey = data.key;

	if (mediaKey === undefined && data.id !== undefined) {
		const Media = new MediaRepository(context.db);

		const mediaRes = await Media.selectSingleById({
			id: data.id,
			validation: {
				enabled: true,
			},
		});
		if (mediaRes.error) return mediaRes;

		mediaKey = mediaRes.data.key;
	}

	//* frees exactly what it deletes, including variants recorded while it ran
	const clearedRes = await ProcessedImages.deleteMultiple({
		returning: ["key", "file_size"],
		where: [
			{
				key: "media_key",
				operator: "=",
				value: mediaKey,
			},
		],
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
		delta: -clearedRes.data.reduce((acc, i) => acc + i.file_size, 0),
		min: 0,
	});
	if (updateStorageRes.error) return updateStorageRes;

	return {
		error: undefined,
		data: undefined,
	};
};

export default clearSingle;
