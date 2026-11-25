import type { FormEmail, FormEmailInput } from "../../types.js";
import localizeText, { type FormLocale } from "./localize-text.js";

/** Picks the subject and message of emails given in code, a form's or the plugin's, for a locale. */
const localizeEmails = (
	emails: readonly FormEmailInput[],
	locale: FormLocale,
): FormEmail[] =>
	emails.map((email) => ({
		...email,
		subject: localizeText(email.subject, locale),
		message:
			email.message === undefined
				? undefined
				: localizeText(email.message, locale),
	}));

export default localizeEmails;
