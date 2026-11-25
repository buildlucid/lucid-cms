import type { LocalizedText } from "../../types.js";
import readLocaleText from "./read-locale-text.js";

/** The content locale a form is read in, and the default one text falls back to. */
export type FormLocale = { current?: string; default?: string };

/**
 * Picks a code-defined form's text for a locale: its own, else the default locale's, else the
 * first one given, so a missing translation never leaves a label empty.
 */
const localizeText = (text: LocalizedText, locale: FormLocale): string => {
	if (typeof text === "string") return text;
	return readLocaleText(text, locale) ?? Object.values(text)[0] ?? "";
};

export default localizeText;
