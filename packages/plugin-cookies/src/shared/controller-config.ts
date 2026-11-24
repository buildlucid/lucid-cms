import type { CookieSettings } from "../types.js";
import escapeHtml from "./escape-html.js";

/** The category key the controller treats as always active. */
export const ESSENTIAL_CATEGORY = "essential";
export const COOKIE_CONFIG_ATTRIBUTE = "data-cookie--config";

/** What `readCookieConfig` reads from the page, named as the controller's `init` options. */
export type ControllerConfig = {
	policyVersion: string;
	cookies: Record<string, string[]>;
	recording: CookieSettings["recording"];
};

/** Add these attributes to the banner when supplying your own markup. */
export const cookieConfigAttributes = ({
	policy,
	recording,
}: CookieSettings) => {
	const config: ControllerConfig = {
		policyVersion: policy.consentVersion,
		cookies: Object.fromEntries(
			policy.categories.map(({ key, cookies }) => [
				key,
				cookies.map(({ name }) => name),
			]),
		),
		recording,
	};

	return `data-cookie--banner="false" ${COOKIE_CONFIG_ATTRIBUTE}="${escapeHtml(JSON.stringify(config))}" hidden`;
};
