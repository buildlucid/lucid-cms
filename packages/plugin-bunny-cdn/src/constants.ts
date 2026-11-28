import packageJson from "../package.json" with { type: "json" };

export const PLUGIN_KEY = "@lucidcms/bunny-cdn";

export const PACKAGE_INFO = {
	name: packageJson.name,
	version: packageJson.version,
};

export const ADAPTER_KEY = "bunny-cdn";
export const API_URL = "https://api.bunny.net";

/** Repeats a purge to catch responses that were still being sent during the first. */
export const REPEAT_PURGE_MS = 10_000;

/** Maximum per-tag purge requests before purging the entire pull zone. */
export const MAX_TAG_PURGES = 5;
