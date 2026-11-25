import type { FormLocale } from "./localize-text.js";

/**
 * Picks text given per locale: the current locale's, or else the default one's. Undefined when it
 * has neither. Read as own keys, as a locale named like `constructor` would otherwise read what
 * every object has.
 */
const readLocaleText = <Text>(
	text: Readonly<Record<string, Text>>,
	locale: FormLocale,
): Text | undefined => {
	for (const code of [locale.current, locale.default]) {
		if (code !== undefined && Object.hasOwn(text, code)) return text[code];
	}
	return undefined;
};

export default readLocaleText;
