import {
	createToolkit,
	defineToolkit,
	runToolkitService,
} from "@lucidcms/core/toolkit";
import type { ToolkitContext } from "@lucidcms/core/types";
import { settingsInputSchema } from "../schema/settings.js";
import getSettings from "../services/get-settings.js";
import type { ResolvedCookieOptions } from "../services/parse-plugin-options.js";
import type { CookieSettingsInput } from "../types.js";

const createCookiesToolkit = (
	context: ToolkitContext,
	options: ResolvedCookieOptions,
) => ({
	/**
	 * Returns the policy a site can show and what it needs to record a decision, in the locale
	 * and version asked for. Null until editors save the settings. Pass the site's `documents`
	 * so its page cache tracks the read.
	 *
	 * @example
	 * ```ts
	 * const settings = await toolkit.cookies.getSettings({ locale: "fr" });
	 * ```
	 */
	getSettings: (
		input: CookieSettingsInput = {},
		documents = createToolkit(context).documents,
	) =>
		runToolkitService({
			schema: settingsInputSchema,
			input,
			handler: (read) =>
				getSettings(context, {
					options,
					input: read,
					publicOnly: false,
					documents,
				}),
			name: { key: "plugin.cookies.toolkit.error.name" },
			message: { key: "plugin.cookies.toolkit.error.message" },
		}),
});

/** Cookie helpers available on `toolkit.cookies` when the cookies plugin is configured. */
export type CookiesToolkit = ReturnType<typeof createCookiesToolkit>;

declare module "@lucidcms/core/types" {
	interface ToolkitServices {
		cookies: CookiesToolkit;
	}
}

const cookiesToolkit = (options: ResolvedCookieOptions) =>
	defineToolkit({
		key: "cookies",
		create: ({ context }) => createCookiesToolkit(context, options),
	});

export default cookiesToolkit;
