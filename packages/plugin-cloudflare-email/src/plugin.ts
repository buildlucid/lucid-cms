import { definePlugin, LucidError } from "@lucidcms/core";
import type { LucidPluginDefinition } from "@lucidcms/core/types";
import cloudflareEmailAdapter from "./adapter.js";
import {
	PACKAGE_INFO,
	PLUGIN_KEY,
	SUPPORTED_RUNTIME_ADAPTER_KEY,
} from "./constants.js";
import type { PluginOptions } from "./types.js";
import { createBindingsArtifact } from "./utils/bindings-artifact.js";

/** Rejects empty names to keep the Worker binding and adapter lookup in sync. */
const validateOptions = (options: PluginOptions) => {
	if (options.binding !== undefined && options.binding.trim().length === 0) {
		throw new TypeError("binding cannot be empty.");
	}
};

/** Sends email through Cloudflare Email Service. Requires the Cloudflare runtime and `email.from`. */
const plugin = (pluginOptions: PluginOptions = {}): LucidPluginDefinition => {
	validateOptions(pluginOptions);

	return definePlugin({
		key: PLUGIN_KEY,
		package: PACKAGE_INFO,
		hooks: {
			runtime: async ({ phase }) => ({
				artifacts:
					phase === "prepare" ? [createBindingsArtifact(pluginOptions)] : [],
			}),
		},
		checkCompatibility: ({ runtimeContext }) => {
			if (runtimeContext.runtime !== SUPPORTED_RUNTIME_ADAPTER_KEY) {
				throw new LucidError({
					message:
						"Cloudflare Email plugin is only supported on the Cloudflare runtime adapter.",
				});
			}
		},
		sources: {
			translations: ["@lucidcms/cloudflare-email/translations"],
		},
		defaults: {
			email: { adapter: cloudflareEmailAdapter(pluginOptions) },
		},
	});
};

export default plugin;
