import type { CloudflareWorkerHandlerArtifact } from "@lucidcms/cloudflare/types";
import { definePlugin, LucidError } from "@lucidcms/core";
import type { LucidPluginDefinition } from "@lucidcms/core/types";
import cloudflareEmailAdapter from "./adapter.js";
import {
	EVENTS_CONSUMER,
	PACKAGE_INFO,
	PLUGIN_KEY,
	SUPPORTED_RUNTIME_ADAPTER_KEY,
} from "./constants.js";
import type { PluginOptions } from "./types.js";
import { createBindingsArtifact } from "./utils/bindings-artifact.js";

const validateOptions = (options: PluginOptions) => {
	const queueName =
		options.events === true ? undefined : options.events?.queueName;
	for (const [name, value] of [
		["binding", options.binding],
		["events.queueName", queueName],
	] as const) {
		if (value !== undefined && value.trim().length === 0) {
			throw new TypeError(`${name} cannot be empty.`);
		}
	}
};

/** Sends email through Cloudflare Email Service. Requires the Cloudflare runtime and `email.from`. */
const plugin = (pluginOptions: PluginOptions = {}): LucidPluginDefinition => {
	validateOptions(pluginOptions);

	return definePlugin({
		key: PLUGIN_KEY,
		package: PACKAGE_INFO,
		hooks: {
			runtime: async ({ phase }) => {
				if (phase === "prepare") {
					return { artifacts: [createBindingsArtifact(pluginOptions)] };
				}

				return {
					artifacts: pluginOptions.events
						? [
								{
									type: "cloudflare:worker-handler",
									custom: {
										event: "queue",
										module: "@lucidcms/cloudflare-email/worker",
										queue: EVENTS_CONSUMER,
									},
								} satisfies CloudflareWorkerHandlerArtifact,
							]
						: [],
				};
			},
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
