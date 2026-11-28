import { definePlugin, LucidError } from "@lucidcms/core";
import { getAdapterUploadLimits } from "@lucidcms/core/extension";
import type { LucidPluginDefinition } from "@lucidcms/core/types";
import cloudflareR2StorageAdapter from "./adapter.js";
import {
	ADAPTER_KEY,
	DEFAULT_MAX_UPLOAD_SIZE,
	PACKAGE_INFO,
	PLUGIN_KEY,
	SUPPORTED_RUNTIME_ADAPTER_KEY,
} from "./constants.js";
import routes from "./routes/index.js";
import type { PluginOptions } from "./types.js";
import { createBindingsArtifact } from "./utils/bindings-artifact.js";

/** Stores media in Cloudflare R2 and adds the bucket binding to the Worker. */
const plugin = (pluginOptions?: PluginOptions): LucidPluginDefinition => {
	const resolvedOptions = pluginOptions ?? {};

	return definePlugin({
		key: PLUGIN_KEY,
		package: PACKAGE_INFO,
		hooks: {
			runtime: async ({ phase }) => ({
				artifacts:
					phase === "prepare" ? [createBindingsArtifact(resolvedOptions)] : [],
			}),
		},
		checkCompatibility: ({ runtimeContext, config }) => {
			if (runtimeContext.runtime !== SUPPORTED_RUNTIME_ADAPTER_KEY) {
				throw new LucidError({
					message:
						"Cloudflare R2 plugin is only supported on the Cloudflare runtime adapter.",
				});
			}

			if (pluginOptions?.http) {
				return;
			}

			//* binding uploads pass through the Worker, so only the types stored here need to fit
			const tooLarge = getAdapterUploadLimits(config, ADAPTER_KEY)
				.filter((limit) => limit.bytes > DEFAULT_MAX_UPLOAD_SIZE)
				.map((limit) => limit.type);
			if (tooLarge.length > 0) {
				throw new LucidError({
					message: `Cloudflare R2 binding uploads proxy files through the Worker. Reduce the upload limit for ${tooLarge.join(", ")} to ${DEFAULT_MAX_UPLOAD_SIZE} bytes with config.media.limits.uploadBytes or uploadBytesByType, or configure the plugin's optional http fallback.`,
				});
			}
		},
		sources: { translations: ["@lucidcms/cloudflare-r2/translations"] },
		defaults: {
			media: {
				storageAdapters: [cloudflareR2StorageAdapter(resolvedOptions)],
			},
		},
		configure: (draft) => {
			if (!resolvedOptions.http) {
				draft.http.routes.push(...routes(resolvedOptions));
			}
		},
	});
};

export default plugin;
