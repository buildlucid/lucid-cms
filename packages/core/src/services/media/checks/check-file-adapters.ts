import { ProcessedImagesRepository } from "../../../libs/repositories/index.js";
import type { ServiceFn } from "../../../utils/services/types.js";
import checkHasMediaStorage from "./check-has-media-storage.js";

/**
 * Refuses replacing a stored file while the adapter holding it, or one holding its processed
 * variants, isn't configured, as their records are the only way to find those files again.
 */
const checkFileAdapters: ServiceFn<
	[{ key: string; adapterKey: string }],
	undefined
> = async (context, data) => {
	const ProcessedImages = new ProcessedImagesRepository(context.db);
	const variantsRes = await ProcessedImages.selectMultiple({
		select: ["storage_adapter_key"],
		where: [{ key: "media_key", operator: "=", value: data.key }],
		validation: { enabled: true },
	});
	if (variantsRes.error) return variantsRes;

	const adapterKeys = new Set([
		data.adapterKey,
		...variantsRes.data.map((variant) => variant.storage_adapter_key),
	]);
	for (const adapterKey of adapterKeys) {
		const storageRes = await checkHasMediaStorage(context, { adapterKey });
		if (storageRes.error) return storageRes;
	}

	return { error: undefined, data: undefined };
};

export default checkFileAdapters;
