import { contentCacheTags } from "@lucidcms/core/extension";
import { defineSiteFunction, type SiteExtension } from "@lucidcms/site";
import { safe } from "@lucidkiln/core";
import { FORMS_COLLECTION_KEY } from "./constants.js";
import renderForm, { type RenderFormOptions } from "./shared/render-form.js";

/** How `form()` draws forms: markup of your own for fields, and extra attributes. */
export type FormsSiteOptions = Pick<
	RenderFormOptions,
	"renderers" | "attributes"
>;

/**
 * Draws a form by its key in the page's locale and the site's environment: `{{ form("contact") }}`.
 * Empty when no form has the key.
 */
const createFormFunction = (options: FormsSiteOptions) =>
	defineSiteFunction(
		async ({ toolkit, locale, version, tagCache }, key: string) => {
			//* so a cached section around the form is drawn again when editors change forms
			tagCache(contentCacheTags.collection(FORMS_COLLECTION_KEY));
			const form = await toolkit.forms?.get(
				{
					key,
					locale,
					//* the site's own environment for forms, or the plugin's default when it leaves forms out
					version: version(FORMS_COLLECTION_KEY) ?? undefined,
				},
				//* the site's reads, which its page store tracks
				toolkit.documents,
			);
			return form?.data ? safe(renderForm(form.data, options)) : "";
		},
	);

declare module "@lucidkiln/core" {
	interface KilnFunctions {
		form: ReturnType<typeof createFormFunction>;
	}
}

/**
 * Adds the `form()` template function to the site plugin. Pass it to the site plugin's
 * `kiln.extensions`.
 *
 * @example
 * ```ts
 * site({ kiln: { extensions: [formsSite()] } });
 * ```
 */
export const formsSite = (options: FormsSiteOptions = {}): SiteExtension => ({
	name: "forms",
	functions: { form: createFormFunction(options) },
});
