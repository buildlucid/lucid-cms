import {
	DEFAULT_KV_PREFIX,
	getKvPrefix,
	resolveKvKey,
} from "@lucidcms/core/extension";
import type {
	KvAdapterInstance,
	KvDeleteManyParams,
	KvGetManyParams,
	KvGetParams,
	ServiceContext,
} from "@lucidcms/core/types";
import { ADAPTER_KEY } from "./constants.js";
import type { PluginOptions } from "./types.js";
import getCloudflareKvExpirationTtl from "./utils/get-cloudflare-kv-expiration-ttl.js";
import parseKvValue from "./utils/parse-kv-value.js";
import { resolveBinding } from "./utils/resolve-binding.js";
import serializeKvValue from "./utils/serialize-kv-value.js";

const MAX_KEY_BYTES = 512;
const CLEAR_BATCH_SIZE = 100;

const cloudflareKvAdapter = (options: PluginOptions): KvAdapterInstance => {
	const prefix = options.prefix ?? DEFAULT_KV_PREFIX;
	const keyPrefix = getKvPrefix(prefix);
	const resolveCloudflareKey = (
		key: string,
		keyOptions?: {
			hash?: boolean;
		},
	) => resolveKvKey(key, keyOptions, { maxKeyBytes: MAX_KEY_BYTES, prefix });

	return {
		type: "kv-adapter",
		key: ADAPTER_KEY,
		get: async <R>(
			context: ServiceContext,
			params: KvGetParams,
		): Promise<R | null> => {
			const { key, ...kvOptions } = params;
			const resolvedKey = resolveCloudflareKey(key, kvOptions);
			const binding = resolveBinding(context, options);
			const value = await binding.get(resolvedKey, { type: "text" });
			if (value === null) return null;

			return parseKvValue(value);
		},
		set: async (context, params): Promise<void> => {
			const { key, value, ...kvOptions } = params;
			const resolvedKey = resolveCloudflareKey(key, kvOptions);
			const expirationTtl = getCloudflareKvExpirationTtl(kvOptions);
			const binding = resolveBinding(context, options);

			await binding.put(resolvedKey, serializeKvValue(value), {
				expirationTtl,
			});
		},
		has: async (context: ServiceContext, params): Promise<boolean> => {
			const { key, ...kvOptions } = params;
			const resolvedKey = resolveCloudflareKey(key, kvOptions);
			const binding = resolveBinding(context, options);
			const value = await binding.get(resolvedKey, { type: "text" });
			return value !== null;
		},
		delete: async (context: ServiceContext, params): Promise<void> => {
			const { key, ...kvOptions } = params;
			const resolvedKey = resolveCloudflareKey(key, kvOptions);
			const binding = resolveBinding(context, options);
			await binding.delete(resolvedKey);
		},
		getMany: async <R>(context: ServiceContext, params: KvGetManyParams) => {
			const { keys, ...kvOptions } = params;
			const binding = resolveBinding(context, options);

			return Promise.all(
				keys.map(async (input) => {
					const { key, ...keyOptions } =
						typeof input === "string"
							? { key: input, ...kvOptions }
							: { ...kvOptions, ...input };
					const value = await binding.get(
						resolveCloudflareKey(key, keyOptions),
						{ type: "text" },
					);

					return {
						key,
						value: value === null ? null : parseKvValue<R>(value),
					};
				}),
			);
		},
		setMany: async (context, params) => {
			const { items, ...kvOptions } = params;
			const binding = resolveBinding(context, options);
			await Promise.all(
				items.map((item) => {
					const { key, value, ...perItemOptions } = item;
					const itemOptions = {
						...(kvOptions ?? {}),
						...perItemOptions,
					};
					const resolvedKey = resolveCloudflareKey(key, itemOptions);
					const expirationTtl = getCloudflareKvExpirationTtl(itemOptions);

					return binding.put(resolvedKey, serializeKvValue(value), {
						expirationTtl,
					});
				}),
			);
		},
		deleteMany: async (context, params: KvDeleteManyParams) => {
			const { keys, ...kvOptions } = params;
			const resolvedKeys = keys.map((input) => {
				const { key, ...keyOptions } =
					typeof input === "string"
						? { key: input, ...kvOptions }
						: { ...kvOptions, ...input };
				return resolveCloudflareKey(key, keyOptions);
			});
			const binding = resolveBinding(context, options);

			for (let i = 0; i < resolvedKeys.length; i += CLEAR_BATCH_SIZE) {
				const batch = resolvedKeys.slice(i, i + CLEAR_BATCH_SIZE);
				await Promise.all(batch.map((key) => binding.delete(key)));
			}
		},
		clear: async (context): Promise<void> => {
			const binding = resolveBinding(context, options);
			let cursor: string | undefined;

			while (true) {
				const keys = cursor
					? await binding.list({
							cursor,
							prefix: keyPrefix || undefined,
						})
					: await binding.list({
							prefix: keyPrefix || undefined,
						});

				if (keys.keys.length > 0) {
					const resolvedKeys = keys.keys.map((key) => key.name);

					for (let i = 0; i < resolvedKeys.length; i += CLEAR_BATCH_SIZE) {
						const batch = resolvedKeys.slice(i, i + CLEAR_BATCH_SIZE);
						await Promise.all(batch.map((key) => binding.delete(key)));
					}
				}

				if (keys.list_complete) break;
				cursor = keys.cursor;
			}
		},
	};
};

export default cloudflareKvAdapter;
