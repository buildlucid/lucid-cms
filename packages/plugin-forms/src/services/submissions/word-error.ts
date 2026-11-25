import type { LocalizedText } from "../../types.js";
import type { FormLocale } from "../forms/localize-text.js";
import readLocaleText from "../forms/read-locale-text.js";

/**
 * A refused answer's message: the project's own wording for its code, in the form's locale or
 * else the default one, or Lucid's English when it gives none.
 */
const wordError = (
	error: { code: string; message: string },
	messages: Readonly<Record<string, LocalizedText>>,
	locale: FormLocale,
): string => {
	//* own keys only, as a code like `constructor` would otherwise read the prototype
	const own = Object.hasOwn(messages, error.code)
		? messages[error.code]
		: undefined;
	if (own === undefined) return error.message;
	if (typeof own === "string") return own;

	return readLocaleText(own, locale) ?? error.message;
};

export default wordError;
