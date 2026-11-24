import { LucidError } from "@lucidcms/core";
import { contentCacheTags } from "@lucidcms/core/extension";
import { defineSiteFunction, type SiteExtension } from "@lucidcms/site";
import { safe } from "@lucidkiln/core";
import { SETTINGS_COLLECTION_KEY } from "./constants.js";
import renderCookieController, {
	type RenderCookieOptions,
} from "./shared/render-cookie-controller.js";
//* brings in the `toolkit.cookies` type
import type {} from "./toolkit/index.js";

export type CookiesSiteOptions = RenderCookieOptions & {
	/** URL of an optional, built site module that starts the cookie controller. */
	script?: string;
};

/** Draws the controller in the page's locale and the site's environment. Empty in previews and until editors save the settings. */
const createCookieControllerFunction = (options: CookiesSiteOptions) =>
	defineSiteFunction(
		async ({ assets, locale, preview, tagCache, toolkit, version }) => {
			if (preview !== null || !toolkit.cookies) return "";

			tagCache(contentCacheTags.collection(SETTINGS_COLLECTION_KEY));
			const settings = await toolkit.cookies.get(
				{ locale, version: version(SETTINGS_COLLECTION_KEY) ?? undefined },
				toolkit.documents,
			);
			if (settings.error) throw new LucidError(settings.error);
			if (settings.data === null) return "";

			const html = renderCookieController(settings.data, options);
			return safe(options.script ? html + assets.script(options.script) : html);
		},
	);

declare module "@lucidkiln/core" {
	interface KilnFunctions {
		cookieController: ReturnType<typeof createCookieControllerFunction>;
	}
}

/**
 * Adds `{{ cookieController() }}` to the site's templates. Pass it to the site plugin's
 * `kiln.extensions`.
 *
 * @example
 * ```ts
 * site({ kiln: { extensions: [cookiesSite()] } });
 * ```
 */
export const cookiesSite = (
	options: CookiesSiteOptions = {},
): SiteExtension => ({
	name: "cookies",
	functions: { cookieController: createCookieControllerFunction(options) },
});
