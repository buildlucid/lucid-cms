import packageJson from "../package.json" with { type: "json" };

export const PLUGIN_KEY = "@lucidcms/cookies";

export const PACKAGE_INFO = {
	name: packageJson.name,
	version: packageJson.version,
};

export const COMPONENTS_MODULE = "@lucidcms/cookies/components";

export const SETTINGS_COLLECTION_KEY = "cookie-settings";
export const RECORDS_TABLE = "plugin_cookies_consent_records";

export const SETTINGS_PATH = "/cookies/settings";
export const RECORDS_PATH = "/cookies/records";
/** Where Lucid mounts the records route, beneath the content API's prefix for project and plugin routes. */
export const RECORDS_URL = `/api/v1/content/e${RECORDS_PATH}`;
/** The page the builder's preview frames, read with the preview's token. */
export const PREVIEW_PATH = "/api/v1/cookies/preview";
/** The script that page starts Lucid's preview with. */
export const PREVIEW_SCRIPT_PATH = "/api/v1/cookies/preview.js";
/** Admin route consent records are exported from, as CSV. */
export const EXPORT_PATH = "/api/v1/cookies/records/export";

/** The permission that reads the settings, which the consent record export goes by. */
export const SETTINGS_READ_PERMISSION =
	`documents:${SETTINGS_COLLECTION_KEY}:read` as const;

/** Days consent records are kept unless `recording.retentionDays` sets another. */
export const DEFAULT_RETENTION_DAYS = 180;
/** Records one export holds at most, so a busy site's export stays a file people can open. */
export const MAX_EXPORT_RECORDS = 50_000;
/** Records the export reads per page. */
export const EXPORT_PAGE_SIZE = 1000;
/** Exports per user within the window. Each one reads every record of its period. */
export const EXPORT_RATE_LIMIT = 10;
export const EXPORT_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;

/** The category key whose cookies are always active, as cookie consent scripts such as `@lucidclient/cookie-controller` treat it. */
export const ESSENTIAL_CATEGORY = "essential";

export const MAX_CATEGORIES = 16;
export const MAX_COOKIES_PER_CATEGORY = 12;

/** What the banner says when editors leave a field empty. Also shown to them as placeholders. */
export const policyDefaults = {
	bannerTitle: "Cookie preferences",
	bannerDescription: "Choose which optional cookies this site can use.",
	detailsTitle: "Cookie settings",
	acceptLabel: "Accept all",
	rejectLabel: "Reject all",
	detailsLabel: "Cookie settings",
	saveLabel: "Save preferences",
	closeLabel: "Close",
	essentialLabel: "Always active",
	policyLabel: "Cookie policy",
	acceptedMessage: "You've accepted all cookies.",
	rejectedMessage: "You've rejected optional cookies.",
	savedMessage: "Your cookie preferences have been saved.",
	updatedMessage: "Your cookie preferences have been updated.",
} as const;
