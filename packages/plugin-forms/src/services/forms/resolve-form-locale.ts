import type { ServiceContext } from "@lucidcms/core/types";
import type { FormSettings } from "../../types.js";
import type { FormLocale } from "./localize-text.js";
import resolveBuilderLocale from "./resolve-builder-locale.js";

/**
 * The locale a form's text is read in and the one it falls back to: the forms collection's for a
 * form editors built, and the project's for one defined in code.
 */
const resolveFormLocale = (
	context: ServiceContext,
	source: FormSettings["source"],
	requested: string | undefined,
): FormLocale =>
	source === "collection"
		? resolveBuilderLocale(context, requested)
		: {
				current: requested,
				default: context.config.localization.defaultLocale ?? undefined,
			};

export default resolveFormLocale;
