import packageJson from "../package.json" with { type: "json" };

export const PLUGIN_KEY = "@lucidcms/cookies";

export const PACKAGE_INFO = {
	name: packageJson.name,
	version: packageJson.version,
};

export const SETTINGS_COLLECTION_KEY = "cookie-settings";
export const RECORDS_TABLE = "plugin_cookies_consent_records";

export const SETTINGS_PATH = "/cookies/settings";
export const RECORDS_PATH = "/cookies/records";
/** Where Lucid mounts the records route, beneath the content API's prefix for project and plugin routes. */
export const RECORDS_URL = `/api/v1/content/e${RECORDS_PATH}`;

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
} as const;
