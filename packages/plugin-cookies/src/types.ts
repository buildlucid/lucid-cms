import type {
	CollectionGroupOptions,
	CollectionLocalizationConfig,
	CollectionPublishingOptions,
} from "@lucidcms/core/types";

/** A cookie a category declares. Text editors left empty is an empty string. */
export type CookieDeclaration = {
	name: string;
	provider: string;
	purpose: string;
	duration: string;
};

/** A category of the policy, with the cookies it declares. Its `key` is `essential` for cookies that are always active. */
export type CookieCategory = {
	key: string;
	label: string;
	description: string;
	cookies: CookieDeclaration[];
};

/**
 * The banner's text and the categories of cookies a site declares, as editors filled them in.
 * Text they left empty has Lucid's default wording, apart from the descriptions.
 */
export type CookiePolicy = {
	/** Raised by editors when the cookies change, so returning visitors are asked again. */
	consentVersion: string;
	bannerTitle: string;
	bannerDescription: string;
	detailsTitle: string;
	detailsDescription: string;
	acceptLabel: string;
	rejectLabel: string;
	detailsLabel: string;
	saveLabel: string;
	closeLabel: string;
	/** Shown beside essential cookies, which visitors can't turn off. */
	essentialLabel: string;
	policyLabel: string;
	/** What to confirm once a visitor accepts everything. */
	acceptedMessage: string;
	rejectedMessage: string;
	savedMessage: string;
	updatedMessage: string;
	/** A path or HTTP(S) address of the site's cookie policy, or null without one. */
	policyUrl: string | null;
	categories: CookieCategory[];
	/** The locale the settings were read in, or null when they aren't translated. */
	locale: string | null;
	/** The version the settings were read from: `latest` or an environment. */
	version: string;
};

/** Which settings to read: a content locale and a version, each defaulting to the website's. */
export type CookieSettingsInput = { locale?: string; version?: string };

/** What a website needs to show the banner and record decisions. Safe to send to a browser. */
export type CookieSettings = {
	policy: CookiePolicy;
	/** Where the browser posts each decision, and the signed policy it sends with it. Null when recording is off. */
	recording: { endpoint: string; token: string } | null;
};

/** Adds the cookie settings editors fill in and, optionally, a private log of visitors' decisions. */
export type CookiesPluginOptions = {
	/** Translate the banner's text and the cookie list. Defaults to false. */
	localized?: CollectionLocalizationConfig;
	/** Environments, review and workflow for the settings, as on any collection. */
	publishing?: CollectionPublishingOptions;
	/** Navigation group. Defaults to a "Privacy" group. */
	group?: CollectionGroupOptions;
	/** Off unless set. `true` keeps decisions for 180 days and limits each IP to 30 a minute. */
	recording?:
		| boolean
		| {
				/**
				 * Set to false to stop recording new decisions while those already recorded still
				 * expire and export. Defaults to true.
				 */
				enabled?: boolean;
				retentionDays?: number;
				/** Set to false when a proxy already limits this route. */
				rateLimit?: false | { limit: number; windowMs: number };
		  };
};
