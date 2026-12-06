import type { ServiceContext } from "../../utils/services/types.js";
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
	publicUrl?: string,
): ResolvedMediaDelivery => {
	const own = (file: MediaDeliveryFile) =>
		storageAdapters.find((adapter) => adapter.key === file.storage.adapterKey)
			?.delivery;
	const ownFile = (
		context: ServiceContext,
		params: MediaDeliveryResolveFileParams,
	) => {
		const resolved = own(params.file)?.resolveFile?.(context, params);
		return resolved && resolved.type !== "unsupported" ? resolved : null;
	};

	return {
		type: delivery.type,
		key: delivery.key,
		publicUrl,
		processImage: delivery.processImage?.bind(delivery),
		resolveFile: (context, params) =>
			ownFile(context, params) ?? delivery.resolveFile(context, params),
		resolveVideo: (context, params) =>
			own(params.file)?.resolveVideo?.(context, params) ??
			delivery.resolveVideo?.(context, params) ??
			null,
		resolveResponseData: (context, params) =>
			own(params.file)?.resolveResponseData?.(context, params) ??
			delivery.resolveResponseData?.(context, params) ??
			null,
		redirect: async (context, params) =>
			(await own(params.file)?.redirect?.(context, params)) ??
			(await delivery.redirect?.(context, params)) ??
			null,
	};
};

export default combineMediaDelivery;
