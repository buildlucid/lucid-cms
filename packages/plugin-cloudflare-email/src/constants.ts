import packageJson from "../package.json" with { type: "json" };

export const PLUGIN_KEY = "@lucidcms/cloudflare-email";
export const ADAPTER_KEY = "cloudflare-email";

export const PACKAGE_INFO = {
	name: packageJson.name,
	version: packageJson.version,
};
export const SUPPORTED_RUNTIME_ADAPTER_KEY = "cloudflare";
export const DEFAULT_EMAIL_BINDING = "LUCID_EMAIL";
/** Combined download cap based on the total message size limit. */
export const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024;
export const ATTACHMENT_TIMEOUT_MS = 15_000;
export const EVENTS_CONSUMER = "LUCID_EMAIL_EVENTS";
/** Retry delay for delivery events without a matching send. */
export const EVENT_RETRY_DELAY_SECONDS = 30;
