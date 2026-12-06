import { definePlugin } from "@lucidcms/core";
import type { LucidPluginDefinition } from "@lucidcms/core/types";
import workerQueuesAdapter from "./adapter/index.js";
import { PACKAGE_INFO, PLUGIN_KEY } from "./constants.js";
import type { WorkerQueuesAdapterOptions } from "./types.js";

/** Configures Lucid to process jobs in a polling worker thread. */
const plugin = (
	pluginOptions?: WorkerQueuesAdapterOptions,
): LucidPluginDefinition => {
	return definePlugin({
		key: PLUGIN_KEY,
		package: PACKAGE_INFO,
		sources: { translations: ["@lucidcms/worker-queues/translations"] },
		defaults: { queue: { adapter: workerQueuesAdapter(pluginOptions ?? {}) } },
	});
};

export default plugin;
