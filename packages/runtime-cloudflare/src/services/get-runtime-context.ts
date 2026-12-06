import type { AdapterRuntimeContext, SharedCache } from "@lucidcms/core/types";
import { ADAPTER_KEY, PACKAGE_INFO } from "../constants.js";
import getCloudflareConnInfo from "../utils/cloudflare-conn-info.js";

/** Describes runtime capabilities and request connection information, with `compiled` matching whether source or built code is running. */
const getRuntimeContext = (params: {
	compiled: boolean;
	/** Defaults to `lucid`, Lucid's own server. */
	host?: string;
	pluginModules?: Record<string, unknown>;
	/** Workers Cache, which only the Worker passes, as `cloudflare:workers` doesn't load in Node. */
	sharedCache?: SharedCache;
}) =>
	({
		runtime: ADAPTER_KEY,
		package: PACKAGE_INFO,
		host: params.host ?? "lucid",
		compiled: params.compiled,
		getConnectionInfo: getCloudflareConnInfo,
		//* Workers send requests from Cloudflare's network, which can't reach the project's private network
		fetchPublic: (url, init) => fetch(url, { ...init, redirect: "manual" }),
		...(params.sharedCache && { sharedCache: params.sharedCache }),
		support: {
			unsupported: {
				databaseAdapter: [
					{
						key: "sqlite",
						message:
							"The SQLite database adapter is not supported in Cloudflare Workers.",
					},
				],
				kvAdapter: [
					{
						key: "sqlite-kv",
						message:
							"The SQLite KV adapter is not supported in Cloudflare Workers, so Lucid uses the passthrough adapter.",
					},
				],
				mediaStorageAdapter: [
					{
						key: "filesystem",
						message:
							"The filesystem media storage adapter is not supported in Cloudflare Workers, so media features are disabled.",
					},
				],
				queueAdapter: [
					{
						key: "worker-queues",
						message:
							"The worker queues adapter is not supported in Cloudflare Workers. Use the Cloudflare Queues adapter, or leave the queue adapter unset to run jobs inline.",
					},
				],
			},
			notices: {
				emailAdapter: [
					{
						key: "passthrough",
						message:
							"You are currently using the email passthrough adapter. This means emails will not be sent and just stored in the database.",
					},
				],
			},
		},
		buildModule: null,
		pluginModules: params.pluginModules,
	}) satisfies AdapterRuntimeContext;

export default getRuntimeContext;
