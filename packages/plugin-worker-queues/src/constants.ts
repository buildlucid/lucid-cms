import packageJson from "../package.json" with { type: "json" };

export const PLUGIN_KEY = "@lucidcms/worker-queues";
/** The queue adapter key, which Lucid stores with each queued job. */
export const ADAPTER_KEY = "worker-queues";

export const PACKAGE_INFO = {
	name: packageJson.name,
	version: packageJson.version,
};
