import { definePlugin, LucidError } from "@lucidcms/core";
import type { LucidPlugin } from "@lucidcms/core/types";
import bunnyCdnAdapter from "./adapter.js";
import { PACKAGE_INFO, PLUGIN_KEY } from "./constants.js";
import type { PluginOptions } from "./types.js";

/** Serves public media through a Bunny pull zone in front of Lucid, purged whenever media changes. */
const plugin: LucidPlugin<PluginOptions> = (pluginOptions) => {
	return definePlugin({
		key: PLUGIN_KEY,
		package: PACKAGE_INFO,
		sources: { translations: ["@lucidcms/bunny-cdn/translations"] },
		checkCompatibility: () => {
			for (const option of ["hostname", "pullZoneId", "apiKey"] as const) {
				if (!pluginOptions[option]) {
					throw new LucidError({
						message: `The Bunny CDN plugin needs its ${option} option.`,
					});
				}
			}
			if (pluginOptions.hostname.includes("/")) {
				throw new LucidError({
					message:
						"The Bunny CDN plugin's hostname is a hostname, such as media.example.com, without https:// or a path.",
				});
			}
		},
		//* core adds the pull zone to the Content Security Policy, as media URLs point at it
		defaults: { cdn: { adapter: bunnyCdnAdapter(pluginOptions) } },
	});
};

export default plugin;
