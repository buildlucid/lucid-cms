import cookieController from "@lucidclient/cookie-controller";
import forms from "@lucidclient/forms";
import { turnstile } from "@lucidclient/forms/turnstile";
import type { CookieSettings } from "@lucidcms/cookies";

document.documentElement.dataset.ready = "true";

forms.init({ extensions: [turnstile] });

/** The settings `components/cookie-banner` wrote beside the banner. Null on pages without it, such as previews. */
const readCookieSettings = (): CookieSettings | null => {
	const json = document.getElementById("cookie-settings")?.textContent;
	return json ? (JSON.parse(json) as CookieSettings) : null;
};

const cookieSettings = readCookieSettings();

if (cookieSettings) {
	const { policy, recording } = cookieSettings;

	cookieController.init({
		policyVersion: policy.consentVersion,
		cookies: Object.fromEntries(
			policy.categories.map(({ key, cookies }) => [
				key,
				cookies.map(({ name }) => name),
			]),
		),
		messages: {
			accepted: policy.acceptedMessage,
			rejected: policy.rejectedMessage,
			saved: policy.savedMessage,
			updated: policy.updatedMessage,
		},
		onConsentChange: (decision) => {
			console.info(
				`[cookies] ${decision.type}:`,
				cookieController.getConsent(),
			);
			//* the plugin's records route keeps each decision with the policy the page showed
			if (!recording || decision.type === "load") return;
			fetch(recording.endpoint, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					eventId: crypto.randomUUID(),
					consentId: decision.uuid,
					action: decision.type,
					categories: Object.fromEntries(
						decision.categories.map(({ category, consented }) => [
							category,
							consented,
						]),
					),
					token: recording.token,
				}),
			}).catch((error: unknown) => console.error("[cookies]", error));
		},
	});
}
