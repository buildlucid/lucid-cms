import type { Session } from "#harness/client";
import {
	createDocument,
	type FieldInput,
	listDocumentIds,
	saveDocument,
} from "./documents.ts";

export const COOKIE_SETTINGS_KEY = "cookie-settings";

/** Where websites read the cookie settings and post decisions. */
export const cookieSettingsPath = "/api/v1/content/e/cookies/settings";
export const cookieRecordsPath = "/api/v1/content/e/cookies/records";

export type CookieSettingsResponse = {
	data: {
		policy: {
			consentVersion: string;
			bannerTitle: string;
			acceptLabel: string;
			acceptedMessage: string;
			categories: Array<{ key: string; label: string }>;
		};
		recording: { endpoint: string; token: string } | null;
	} | null;
};

const text = (key: string, value: string): FieldInput => ({
	key,
	type: "text",
	value,
});

/** The settings' fields with one optional category, under a consent version and banner title. */
export const cookieSettings = (options: {
	consentVersion: string;
	bannerTitle: string;
}): FieldInput[] => [
	text("consentVersion", options.consentVersion),
	text("bannerTitle", options.bannerTitle),
	{
		key: "categories",
		type: "repeater",
		groups: [
			{
				ref: "analytics",
				order: 0,
				fields: [
					text("key", "analytics"),
					text("label", "Analytics"),
					{
						key: "cookies",
						type: "repeater",
						groups: [{ ref: "ga", order: 0, fields: [text("name", "_ga")] }],
					},
				],
			},
		],
	},
];

/**
 * Saves the cookie settings and returns their document's ID. There is one settings document, so
 * it is created the first time and saved over after that.
 */
export const saveCookieSettings = async (
	admin: Session,
	fields: FieldInput[],
): Promise<number> => {
	const [id] = await listDocumentIds(admin, COOKIE_SETTINGS_KEY);
	if (id === undefined) {
		return createDocument(admin, COOKIE_SETTINGS_KEY, { fields });
	}

	await saveDocument(admin, COOKIE_SETTINGS_KEY, id, { fields });
	return id;
};
