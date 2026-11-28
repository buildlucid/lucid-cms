import type { ResolvedMediaStorageAdapter } from "../media-storage/types.js";
import type {
	MediaDeliveryAdapterInstance,
	MediaDeliveryFile,
	MediaDeliveryResolveFileParams,
	ResolvedMediaDelivery,
} from "./types.js";

/**
 * Prefers the storage adapter's delivery for its files, then uses the configured delivery adapter.
 * The original adapters keep their lifecycle hooks.
 */
const combineMediaDelivery = (
	delivery: MediaDeliveryAdapterInstance,
	storageAdapters: ResolvedMediaStorageAdapter[],
	publicHost?: string,
): ResolvedMediaDelivery => {
	const own = (file: MediaDeliveryFile) =>
		storageAdapters.find((adapter) => adapter.key === file.storage.adapterKey)
			?.delivery;
	const ownFile = (params: MediaDeliveryResolveFileParams) => {
		const resolved = own(params.file)?.resolveFile?.(params);
		return resolved && resolved.type !== "unsupported" ? resolved : null;
	};

	return {
		type: delivery.type,
		key: delivery.key,
		publicHost,
		resolveAdapterKey: (params) =>
			ownFile(params) ? params.file.storage.adapterKey : delivery.key,
		processImage: delivery.processImage?.bind(delivery),
		resolveFile: (params) => ownFile(params) ?? delivery.resolveFile(params),
		resolveVideo: (params) =>
			own(params.file)?.resolveVideo?.(params) ??
			delivery.resolveVideo?.(params) ??
			null,
		resolveResponseData: (params) =>
			own(params.file)?.resolveResponseData?.(params) ??
			delivery.resolveResponseData?.(params) ??
			null,
		redirect: async (params) =>
			(await own(params.file)?.redirect?.(params)) ??
			(await delivery.redirect?.(params)) ??
			null,
	};
};

export default combineMediaDelivery;
