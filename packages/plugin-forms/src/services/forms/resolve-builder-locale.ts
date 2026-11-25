import { resolveCollectionLocalization } from "@lucidcms/core/extension";
import type { ServiceContext } from "@lucidcms/core/types";
import { FORMS_COLLECTION_KEY } from "../../constants.js";
import type { FormLocale } from "./localize-text.js";

/**
 * Resolves the form locale and its fallback using the collection default, which may differ from
 * the project default. Unsupported locales use that default; unlocalized forms have no locale.
 */
const resolveBuilderLocale = (
	context: ServiceContext,
	requested: string | undefined,
): FormLocale => {
	const collection = context.config.collections.find(
		(item) => item.key === FORMS_COLLECTION_KEY,
	);
	if (!collection) {
		return {
			current: requested,
			default: context.config.localization.defaultLocale ?? undefined,
		};
	}

	const localization = resolveCollectionLocalization({
		localization: context.config.localization,
		collection,
	});
	const fallback = localization.defaultLocale ?? undefined;
	if (!localization.enabled) return { current: undefined, default: fallback };

	return {
		current:
			requested === undefined || localization.locales.includes(requested)
				? requested
				: fallback,
		default: fallback,
	};
};

export default resolveBuilderLocale;
