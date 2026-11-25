import { editable } from "@lucidcms/client/preview";
import { z } from "@lucidcms/core";
import { createToolkit } from "@lucidcms/core/toolkit";
import type { ServiceFn } from "@lucidcms/core/types";
import { policyDefaults, SETTINGS_COLLECTION_KEY } from "../../constants.js";
import type { HtmlAttributes } from "../../shared/write-attributes.js";
import type {
	CookieCategory,
	CookieDeclaration,
	CookieSettings,
} from "../../types.js";
import getDefaultLocale from "../get-default-locale.js";

const values = z.record(z.string(), z.unknown());

/** The parts of the previewed settings document the reader uses. Loose, to keep the edit targets a preview read puts on it. */
const documentSchema = z.looseObject({ fields: values });

/**
 * A repeater's items as a preview read returns them, each with its edit target. Loose objects
 * rather than records, as items also carry a symbol key a record would refuse.
 */
const itemsSchema = z.array(z.looseObject({})).catch([]);

/** The field each button's label comes from, by what the button does. */
export const actionLabels = {
	accept: "acceptLabel",
	reject: "rejectLabel",
	details: "detailsLabel",
	save: "saveLabel",
	dismiss: "closeLabel",
} as const satisfies Record<string, keyof typeof policyDefaults>;

/** What a button of the banner or the preferences does. */
export type PreviewAction = keyof typeof actionLabels;

/** The messages that confirm a choice, in the order visitors can meet them. */
const messageFields = [
	"acceptedMessage",
	"rejectedMessage",
	"savedMessage",
	"updatedMessage",
] as const;

export type PreviewSettings = {
	settings: CookieSettings;
	/** Marks each part with the field it comes from, so the builder can pick and edit it. */
	marks: {
		bannerTitle: HtmlAttributes;
		bannerDescription: HtmlAttributes;
		detailsTitle: HtmlAttributes;
		detailsDescription: HtmlAttributes;
		action: (action: PreviewAction) => HtmlAttributes;
		policyLink: HtmlAttributes;
		essential: HtmlAttributes;
		category: (category: CookieCategory) => HtmlAttributes;
		categoryLabel: (category: CookieCategory) => HtmlAttributes;
		categoryDescription: (category: CookieCategory) => HtmlAttributes;
		cookie: (cookie: CookieDeclaration) => HtmlAttributes;
		trigger: HtmlAttributes;
	};
	/** The messages that confirm a choice, which a site only shows once a visitor has chosen. */
	messages: Array<{ text: string; attributes: HtmlAttributes }>;
};

/** A field's text without stray spaces, or the fallback when it is empty. */
const readText = (value: unknown, fallback = ""): string =>
	typeof value === "string" && value.trim() !== "" ? value.trim() : fallback;

/**
 * Reads cookie settings and unsaved edits by preview token. Uses placeholders so editors can see
 * incomplete entries. Returns null for previews of other collections.
 */
const readPreviewSettings: ServiceFn<
	[{ token: string; locale?: string }],
	PreviewSettings | null
> = async (context, data) => {
	const toolkit = createToolkit(context);
	const preview = await toolkit.previews.resolve({ token: data.token });
	if (preview.error) return preview;
	if (preview.data.entry.collectionKey !== SETTINGS_COLLECTION_KEY) {
		return { error: undefined, data: null };
	}

	//* falls back as the website's read does, so the preview shows the same text
	const defaultLocale = getDefaultLocale(context);
	const documentRes = await toolkit.documents.getSingle({
		collectionKey: SETTINGS_COLLECTION_KEY,
		version: "latest",
		preview: data.token,
		locale: data.locale ?? defaultLocale,
		fallbackLocale: defaultLocale,
		filter: { id: preview.data.entry.documentId },
		depth: 0,
	});
	if (documentRes.error) return documentRes;
	if (documentRes.data === null) return { error: undefined, data: null };

	const document = documentSchema.parse(documentRes.data);
	const { fields } = document;
	/** The repeater item each drawn category and cookie comes from. */
	const sources = new Map<CookieCategory | CookieDeclaration, unknown>();

	const categories = itemsSchema
		.parse(fields.categories)
		.map((source, index) => {
			const key = readText(source.key, `category-${index + 1}`);
			const category: CookieCategory = {
				key,
				label: readText(source.label, key),
				description: readText(source.description),
				cookies: itemsSchema.parse(source.cookies).map((item) => {
					const cookie: CookieDeclaration = {
						name: readText(item.name, "…"),
						provider: readText(item.provider),
						purpose: readText(item.purpose),
						duration: readText(item.duration),
					};
					sources.set(cookie, item);
					return cookie;
				}),
			};
			sources.set(category, source);
			return category;
		});
	const copyText = Object.fromEntries(
		Object.entries(policyDefaults).map(([key, fallback]) => [
			key,
			readText(fields[key], fallback),
		]),
	) as Record<keyof typeof policyDefaults, string>;

	return {
		error: undefined,
		data: {
			settings: {
				policy: {
					...copyText,
					consentVersion: readText(fields.consentVersion, "1"),
					detailsDescription: readText(fields.detailsDescription),
					//* the link is only shown, so an address still being typed is never followed
					policyUrl: readText(fields.policyUrl) === "" ? null : "#",
					categories,
					locale: data.locale ?? null,
					environment: "latest",
				},
				//* nothing on the preview records a decision
				recording: null,
			},
			marks: {
				bannerTitle: { ...editable(document, "bannerTitle") },
				bannerDescription: { ...editable(document, "bannerDescription") },
				detailsTitle: { ...editable(document, "detailsTitle") },
				detailsDescription: { ...editable(document, "detailsDescription") },
				action: (action) => ({
					...editable(document, actionLabels[action]),
				}),
				policyLink: { ...editable(document, "policyLabel") },
				essential: { ...editable(document, "essentialLabel") },
				category: (category) => ({ ...editable(sources.get(category)) }),
				categoryLabel: (category) => ({
					...editable(sources.get(category), "label"),
				}),
				categoryDescription: (category) => ({
					...editable(sources.get(category), "description"),
				}),
				cookie: (cookie) => ({ ...editable(sources.get(cookie)) }),
				trigger: { ...editable(document, "detailsLabel") },
			},
			messages: messageFields.map((key) => ({
				text: copyText[key],
				attributes: { ...editable(document, key) },
			})),
		},
	};
};

export default readPreviewSettings;
