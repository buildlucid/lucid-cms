import { definePlugin, LucidError } from "@lucidcms/core";
import { addContentSecurityPolicySources } from "@lucidcms/core/extension";
import type { LucidPlugin } from "@lucidcms/core/types";
import bunnyStreamStorageAdapter from "./adapter.js";
import { API_URL, PACKAGE_INFO, PLUGIN_KEY } from "./constants.js";
import webhookRoute from "./routes/webhook.js";
import type { PluginOptions } from "./types.js";

/**
 * Stores videos in a Bunny Stream library, which streams them as HLS. Other media types keep
 * going to the project's other storage adapter.
 */
const plugin: LucidPlugin<PluginOptions> = (pluginOptions) => {
	const { readOnlyApiKey } = pluginOptions;

	return definePlugin({
		key: PLUGIN_KEY,
		package: PACKAGE_INFO,
		sources: { translations: ["@lucidcms/bunny-stream/translations"] },
		checkCompatibility: () => {
			for (const option of [
				"libraryId",
				"apiKey",
				"cdnHostname",
				"tokenAuthKey",
			] as const) {
				if (!pluginOptions[option]) {
					throw new LucidError({
						message: `The Bunny Stream plugin needs its ${option} option.`,
					});
				}
			}
			if (pluginOptions.cdnHostname.includes("/")) {
				throw new LucidError({
					message:
						"The Bunny Stream plugin's cdnHostname is a hostname, such as vz-abc123-456.b-cdn.net, without https:// or a path.",
				});
			}
		},
		defaults: {
			media: { storageAdapters: [bunnyStreamStorageAdapter(pluginOptions)] },
		},
		configure: (draft) => {
			//* the admin uploads to Bunny, plays videos from the library's CDN, and hls.js plays them from a blob URL
			const cdn = `https://${pluginOptions.cdnHostname}`;
			addContentSecurityPolicySources(draft, {
				connectSrc: [cdn, API_URL],
				mediaSrc: [cdn, "blob:"],
			});
			if (readOnlyApiKey) {
				draft.http.routes.push(
					webhookRoute({ libraryId: pluginOptions.libraryId, readOnlyApiKey }),
				);
			}
		},
	});
};

export default plugin;
