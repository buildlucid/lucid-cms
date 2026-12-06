import { definePlugin } from "@lucidcms/core";
import type { LucidPlugin } from "@lucidcms/core/types";
import redisKvAdapter from "./adapter.js";
import { PACKAGE_INFO, PLUGIN_KEY } from "./constants.js";
import type { PluginOptions } from "./types.js";

/** Provides KV storage through Redis. Keys start with `lucid:` unless `prefix` says otherwise. */
const plugin: LucidPlugin<PluginOptions> = (pluginOptions) => {
	return definePlugin({
		key: PLUGIN_KEY,
		package: PACKAGE_INFO,
		defaults: { kv: { adapter: redisKvAdapter(pluginOptions) } },
	});
};

export default plugin;
