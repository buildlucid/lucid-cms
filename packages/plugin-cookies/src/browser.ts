import {
	COOKIE_CONFIG_ATTRIBUTE,
	type ControllerConfig,
} from "./shared/controller-config.js";

export {
	cookieConfigAttributes,
	type ControllerConfig,
} from "./shared/controller-config.js";
export {
	default as renderCookieController,
	type RenderCookieOptions,
} from "./shared/render-cookie-controller.js";
export type { CookiePolicy, CookieSettings } from "./types.js";

/** Browsers drop `keepalive` requests over 64 KiB, so larger records send as normal requests. */
const KEEPALIVE_BYTES = 60_000;

/** The parts of the controller's `onConsentChange` argument a record needs. */
export type ConsentDecision = {
	type: "load" | "accept" | "reject" | "save" | "update";
	uuid: string;
	categories: { category: string; consented: boolean }[];
};

/**
 * Reads the rendered policy version and categories. Returns null when no controller is present,
 * such as in previews.
 */
export const readCookieConfig = (): ControllerConfig | null => {
	const config = document
		.querySelector(`[${COOKIE_CONFIG_ATTRIBUTE}]`)
		?.getAttribute(COOKIE_CONFIG_ATTRIBUTE);
	if (!config) return null;

	try {
		return JSON.parse(config) as ControllerConfig;
	} catch {
		return null;
	}
};

/**
 * Records decisions against the displayed policy. Skips load events and disabled recording.
 * Rejects failed storage without changing the saved choice.
 */
export const recordConsent = async (
	config: ControllerConfig,
	decision: ConsentDecision,
) => {
	if (!config.recording || decision.type === "load") return;

	const body = JSON.stringify({
		eventId: crypto.randomUUID(),
		consentId: decision.uuid,
		action: decision.type,
		categories: Object.fromEntries(
			decision.categories.map(({ category, consented }) => [
				category,
				consented,
			]),
		),
		token: config.recording.token,
	});

	const response = await fetch(config.recording.endpoint, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		credentials: "omit",
		keepalive: body.length <= KEEPALIVE_BYTES,
		body,
	});
	if (!response.ok) {
		throw new Error(`Consent recording returned HTTP ${response.status}`);
	}
};
