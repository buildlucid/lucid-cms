import { pluginPublicPath } from "@lucidcms/core/extension";
import packageJson from "../package.json" with { type: "json" };

export const PLUGIN_KEY = "@lucidcms/site";

export const PACKAGE_INFO = {
	name: packageJson.name,
	version: packageJson.version,
};
export const COMPONENTS_MODULE = "@lucidcms/site/components";
/** Clears stored pages from the admin's Operations page. */
export const CLEAR_CACHE_ROUTE = "/api/v1/site/clear-cache";

export const TEMPLATE_EXTENSION = ".kiln";
export const DEFAULT_SITE_DIRECTORY = "site";
export const PAGES_DIRECTORY = "pages";
/** Where `site:build` writes the static site, relative to the project root. */
export const DEFAULT_STATIC_OUTPUT_DIRECTORY = "dist-site";

/** The script that connects a development page to Vite's dev server, for reloads and hot updates. */
export const VITE_CLIENT = "/@vite/client";
export const CLOUDFLARE_RUNTIME = "cloudflare";

export const errorPages = {
	notFound: "pages/_404.kiln",
	serverError: "pages/_500.kiln",
} as const;

export const HTML_CONTENT_TYPE = "text/html; charset=utf-8";
/** Content types for page files ending in another extension, such as `pages/feed.xml.kiln`. */
export const contentTypes: Record<string, string> = {
	xml: "application/xml; charset=utf-8",
	rss: "application/rss+xml; charset=utf-8",
	txt: "text/plain; charset=utf-8",
	json: "application/json; charset=utf-8",
};

export const redirectStatuses = [301, 302, 303, 307, 308] as const;

export const CLIENT_SCRIPT_PATH = pluginPublicPath(PLUGIN_KEY, "lucid.js");
/** The outlet UI components add their head content to, such as Svelte's `<svelte:head>`. */
export const HEAD_OUTLET = "head";
export const ISLANDS_URL = `/${pluginPublicPath(PLUGIN_KEY, "islands")}/`;

/**
 * Default KV lifetime for pages, islands and fragments. Bounds storage for orphaned build
 * namespaces; tokens handle stale entries.
 */
export const DEFAULT_STORE_LIFETIME_SECONDS = 30 * 24 * 60 * 60;

/**
 * Render timeout for shared pages. Leaves time for cleanup within Cloudflare's `waitUntil`
 * window after disconnect.
 */
export const STORED_RENDER_TIMEOUT_MS = 25_000;

/** Shared page and fragment tag rotated by `site:clear-cache`. */
export const STORE_CACHE_TAG = `${PLUGIN_KEY}:store`;

export const storeKeys = {
	page: (version: string, locale: string, path: string) =>
		`${PLUGIN_KEY}:page:${version}:${locale}:${path}`,
	island: (id: string) => `${PLUGIN_KEY}:island:${id}`,
	fragment: (key: string) => `${PLUGIN_KEY}:fragment:${key}`,
} as const;
