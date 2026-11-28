import type { LucidConfig } from "../../types/config.js";
import deepMerge from "../../utils/helpers/deep-merge.js";

/** Adapter instances belong to their provider and must never be recursively merged. */
const withoutAdapters = (
	config: Partial<LucidConfig>,
): Partial<LucidConfig> => ({
	...config,
	media: config.media && {
		...config.media,
		storageAdapters: undefined,
		deliveryAdapter: undefined,
	},
	email: config.email && { ...config.email, adapter: undefined },
	captcha: config.captcha && { ...config.captcha, adapter: undefined },
	cdn: config.cdn && { ...config.cdn, adapter: undefined },
	kv: config.kv && { ...config.kv, adapter: undefined },
	queue: config.queue && { ...config.queue, adapter: undefined },
});

/**
 * Merges config over defaults. Set appendStorageAdapters to add plugin adapters in order.
 */
const mergeConfig = (
	config: Partial<LucidConfig>,
	defaultConfig: Partial<LucidConfig>,
	options?: { appendStorageAdapters?: boolean },
) => {
	const merged = deepMerge(
		deepMerge({}, withoutAdapters(defaultConfig)),
		withoutAdapters(config),
	);
	if (merged.media) {
		const storageAdapters = config.media?.storageAdapters;
		if (storageAdapters === undefined) {
			merged.media.storageAdapters = defaultConfig.media?.storageAdapters;
		} else if (options?.appendStorageAdapters) {
			merged.media.storageAdapters = [
				...(defaultConfig.media?.storageAdapters ?? []),
				...storageAdapters,
			];
		} else {
			merged.media.storageAdapters = storageAdapters;
		}
		merged.media.deliveryAdapter =
			config.media?.deliveryAdapter !== undefined
				? config.media.deliveryAdapter
				: defaultConfig.media?.deliveryAdapter;
	}
	if (merged.email)
		merged.email.adapter =
			config.email?.adapter !== undefined
				? config.email.adapter
				: defaultConfig.email?.adapter;
	if (merged.captcha)
		merged.captcha.adapter =
			config.captcha?.adapter !== undefined
				? config.captcha.adapter
				: defaultConfig.captcha?.adapter;
	if (merged.cdn)
		merged.cdn.adapter =
			config.cdn?.adapter !== undefined
				? config.cdn.adapter
				: defaultConfig.cdn?.adapter;
	if (merged.kv)
		merged.kv.adapter =
			config.kv?.adapter !== undefined
				? config.kv.adapter
				: defaultConfig.kv?.adapter;
	if (merged.queue)
		merged.queue.adapter =
			config.queue?.adapter !== undefined
				? config.queue.adapter
				: defaultConfig.queue?.adapter;
	return merged;
};

export default mergeConfig;
