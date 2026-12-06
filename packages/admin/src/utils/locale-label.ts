import contentLocaleStore from "@/store/contentLocaleStore/contentLocaleStore";

/** Locale label or code. `withCode` adds the code, for example `French (fr)`. */
export const getLocaleLabel = (
	code: string,
	options?: { withCode?: boolean },
) => {
	const label = contentLocaleStore.get.locales.find(
		(locale) => locale.code === code,
	)?.label;
	if (!label) return code;
	return options?.withCode ? `${label} (${code})` : label;
};
