import {
	MediaRepository,
	ProcessedImagesRepository,
} from "../../libs/repositories/index.js";
import type { ServiceFn } from "../../utils/services/types.js";
import adjustStorageUsage from "../media/adjust-storage-usage.js";
import deleteFilesAfterCommit from "../media/helpers/delete-files-after-commit.js";
import purgeSharedMediaCache from "../media/helpers/purge-shared-media-cache.js";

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
	if (context.mediaStorage.length === 0) {
		return { error: undefined, data: undefined };
	}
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

	//* frees exactly what it deletes, including variants recorded while it ran, and leaves those
	//* an unconfigured adapter holds, whose records are the only way to find their files
	const clearedRes = await ProcessedImages.deleteMultiple({
		returning: ["key", "storage_adapter_key", "file_size"],
		where: [
			{
				key: "media_key",
				operator: "=",
				value: mediaKey,
			},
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
	//* Purge after file deletion to prevent refills, even if only the cache held variants. Clears
	//* by key alone come from media edits, whose change notice purges the media instead.
	if (data.id !== undefined) await purgeSharedMediaCache(context, [data.id]);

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
