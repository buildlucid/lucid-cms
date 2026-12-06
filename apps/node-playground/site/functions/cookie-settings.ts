import type { CookieSettings } from "@lucidcms/cookies";
import { LucidError } from "@lucidcms/core";
import { contentCacheTags } from "@lucidcms/core/extension";
import { defineSiteFunction } from "@lucidcms/site";

/** Reads the cookies plugin's settings in the page's locale, for `components/cookie-banner`. Null in previews and until editors save the settings. */
const cookieSettings = defineSiteFunction(
	async ({
		toolkit,
		locale,
		version,
		tagCache,
		preview,
	}): Promise<CookieSettings | null> => {
		if (preview !== null || !toolkit.cookies) return null;

		//* so stored pages are drawn again when editors change the settings
		tagCache(contentCacheTags.collection("cookie-settings"));
		const read = await toolkit.cookies.getSettings(
			{ locale, version: version("cookie-settings") ?? undefined },
			toolkit.documents,
		);
		if (read.error) throw new LucidError(read.error);
		return read.data;
	},
);

export default cookieSettings;
