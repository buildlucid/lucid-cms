import type { Form } from "../types.js";
import readText from "./read-text.js";
import type { FormAttributes } from "./render-form.js";

/**
 * Builds `@lucidclient/forms` attributes for Turnstile and reCAPTCHA from public adapter settings.
 * For other adapters, returns null and the site renders its widget from `form.captcha`.
 */
const captchaAttributes = (
	captcha: NonNullable<Form["captcha"]>,
): FormAttributes | null => {
	const { client } = captcha;
	const siteKey = readText(client.siteKey);
	if (siteKey === null) return null;

	const shared = {
		"data-sitekey": siteKey,
		"data-action": captcha.action,
		"data-response-field-name": captcha.field,
	};

	switch (captcha.adapter) {
		case "cloudflare-turnstile":
			return {
				"data-form--captcha": "turnstile",
				...shared,
				"data-size": readText(client.size),
				"data-appearance": readText(client.appearance),
			};
		case "google-recaptcha":
			return {
				"data-form--captcha": "recaptcha",
				...shared,
				//* the adapter checks tokens with reCAPTCHA Enterprise
				"data-enterprise": true,
				"data-score": client.mode === "score",
			};
		default:
			return null;
	}
};

export default captchaAttributes;
