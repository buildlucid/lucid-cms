import { resolveCollectionLocalization } from "@lucidcms/core/extension";
import type { ServiceContext } from "@lucidcms/core/types";
import { SETTINGS_COLLECTION_KEY } from "../constants.js";

/**
 * The locale the settings' text falls back to: the settings collection's own default when it sets
 * one, which may differ from the project's.
 */
const getDefaultLocale = (context: ServiceContext): string | undefined => {
	const collection = context.config.collections.find(
		(item) => item.key === SETTINGS_COLLECTION_KEY,
	);

	return (
		(collection
			? resolveCollectionLocalization({
					localization: context.config.localization,
					collection,
				}).defaultLocale
			: context.config.localization.defaultLocale) ?? undefined
	);
};

export default getDefaultLocale;
