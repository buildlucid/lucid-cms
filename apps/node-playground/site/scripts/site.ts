import cookieController from "@lucidclient/cookie-controller";
import forms from "@lucidclient/forms";
import { turnstile } from "@lucidclient/forms/turnstile";
import { readCookieConfig, recordConsent } from "@lucidcms/cookies/browser";

document.documentElement.dataset.ready = "true";

forms.init({ extensions: [turnstile] });

const cookieConfig = readCookieConfig();

if (cookieConfig) {
	cookieController.init({
		policyVersion: cookieConfig.policyVersion,
		cookies: cookieConfig.cookies,
		onConsentChange: (decision) => {
			recordConsent(cookieConfig, decision).catch((error: unknown) =>
				console.error("[cookies]", error),
			);
			console.info(
				`[cookies] ${decision.type}:`,
				cookieController.getConsent(),
			);
		},
	});
}
