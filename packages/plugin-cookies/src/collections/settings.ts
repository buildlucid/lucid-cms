import { copy, defineCollection, field } from "@lucidcms/core";
import type { ContentFieldNode } from "@lucidcms/core/types";
import {
	MAX_CATEGORIES,
	MAX_COOKIES_PER_CATEGORY,
	PREVIEW_PATH,
	policyDefaults,
	SETTINGS_COLLECTION_KEY,
} from "../constants.js";
import {
	categoryKeySchema,
	consentVersionSchema,
	longTextSchema,
	mediumTextSchema,
	policyUrlSchema,
	shortTextSchema,
} from "../schema/settings.js";
import type { ResolvedCookieOptions } from "../services/parse-plugin-options.js";

/** A closed group of the messages that confirm a visitor's choice, as their defaults suit most sites. */
const messages = (key: string, fields: ContentFieldNode[]) =>
	field.collapsible(key, {
		//* inline, so the messages stay top-level fields
		output: "inline",
		defaultOpen: false,
		details: {
			label: copy("admin:plugin.cookies.groups.messages"),
			description: copy("admin:plugin.cookies.messages.description"),
		},
		fields,
	});

/** A message that confirms a visitor's choice, with its default as the placeholder. */
const message = (
	key:
		| "acceptedMessage"
		| "rejectedMessage"
		| "savedMessage"
		| "updatedMessage",
) =>
	field.text(key, {
		details: {
			label: copy(`admin:plugin.cookies.fields.${key}`),
			placeholder: policyDefaults[key],
		},
		localized: true,
		validation: { schema: mediumTextSchema },
		ui: { width: 6 },
	});

/**
 * Singleton for banner copy and declared cookies, organized into banner, preferences and
 * cookie-list tabs, with a preview that shows the banner and preferences as they change.
 */
const settingsCollection = (
	options: ResolvedCookieOptions,
	features: {
		/** The CMS's address, which serves the page the builder's preview frames. */
		url: string;
	},
) =>
	defineCollection({
		key: SETTINGS_COLLECTION_KEY,
		mode: "single",
		localized: options.localized,
		revisions: true,
		publishing: options.publishing,
		group: options.group,
		details: {
			labels: {
				singular: copy("admin:plugin.cookies.collection.label"),
				plural: copy("admin:plugin.cookies.collection.label"),
			},
			description: copy("admin:plugin.cookies.collection.description"),
		},
		ai: {
			instructions:
				"The website's cookie banner and preferences dialog, and the cookies it declares. Empty text fields use the defaults shown as their placeholders. The website's code reads category keys, so don't rename them, and the key `essential` marks cookies that are always active. Only raise `consentVersion` when the cookies or their purposes change, as it asks every returning visitor to choose again.",
		},
		preview: {
			//* the page shows the wording, as each website draws the banner its own way
			mode: "illustration",
			url: ({ locale }) => {
				const page = new URL(PREVIEW_PATH, features.url);
				if (locale !== null) page.searchParams.set("locale", locale);
				return page;
			},
		},
		fields: [
			field.tab("banner", {
				details: { label: copy("admin:plugin.cookies.tabs.banner") },
				fields: [
					field.text("bannerTitle", {
						details: {
							label: copy("admin:plugin.cookies.fields.bannerTitle"),
							placeholder: policyDefaults.bannerTitle,
						},
						localized: true,
						validation: { schema: shortTextSchema },
					}),
					field.textarea("bannerDescription", {
						details: {
							label: copy("admin:plugin.cookies.fields.bannerDescription"),
							placeholder: policyDefaults.bannerDescription,
						},
						localized: true,
						validation: { schema: longTextSchema },
					}),
					field.text("policyLabel", {
						details: {
							label: copy("admin:plugin.cookies.fields.policyLabel"),
							placeholder: policyDefaults.policyLabel,
						},
						localized: true,
						validation: { schema: shortTextSchema },
						ui: { width: 6 },
					}),
					field.text("policyUrl", {
						details: { label: copy("admin:plugin.cookies.fields.policyUrl") },
						localized: true,
						validation: { schema: policyUrlSchema },
						ui: { width: 6 },
					}),
					field.collapsible("bannerButtons", {
						//* inline, so the labels stay top-level fields; closed, as the placeholders suit most sites
						output: "inline",
						defaultOpen: false,
						details: { label: copy("admin:plugin.cookies.groups.buttons") },
						fields: [
							field.text("acceptLabel", {
								details: {
									label: copy("admin:plugin.cookies.fields.acceptLabel"),
									placeholder: policyDefaults.acceptLabel,
								},
								localized: true,
								validation: { schema: shortTextSchema },
								ui: { width: 4 },
							}),
							field.text("rejectLabel", {
								details: {
									label: copy("admin:plugin.cookies.fields.rejectLabel"),
									placeholder: policyDefaults.rejectLabel,
								},
								localized: true,
								validation: { schema: shortTextSchema },
								ui: { width: 4 },
							}),
							field.text("detailsLabel", {
								details: {
									label: copy("admin:plugin.cookies.fields.detailsLabel"),
									placeholder: policyDefaults.detailsLabel,
								},
								localized: true,
								validation: { schema: shortTextSchema },
								ui: { width: 4 },
							}),
						],
					}),
					messages("bannerMessages", [
						message("acceptedMessage"),
						message("rejectedMessage"),
					]),
				],
			}),
			field.tab("preferences", {
				details: { label: copy("admin:plugin.cookies.tabs.preferences") },
				fields: [
					field.text("detailsTitle", {
						details: {
							label: copy("admin:plugin.cookies.fields.detailsTitle"),
							placeholder: policyDefaults.detailsTitle,
						},
						localized: true,
						validation: { schema: shortTextSchema },
					}),
					field.textarea("detailsDescription", {
						details: {
							label: copy("admin:plugin.cookies.fields.detailsDescription"),
						},
						localized: true,
						validation: { schema: longTextSchema },
					}),
					field.collapsible("preferencesButtons", {
						//* inline, so the labels stay top-level fields; closed, as the placeholders suit most sites
						output: "inline",
						defaultOpen: false,
						details: { label: copy("admin:plugin.cookies.groups.buttons") },
						fields: [
							field.text("saveLabel", {
								details: {
									label: copy("admin:plugin.cookies.fields.saveLabel"),
									placeholder: policyDefaults.saveLabel,
								},
								localized: true,
								validation: { schema: shortTextSchema },
								ui: { width: 4 },
							}),
							field.text("closeLabel", {
								details: {
									label: copy("admin:plugin.cookies.fields.closeLabel"),
									placeholder: policyDefaults.closeLabel,
								},
								localized: true,
								validation: { schema: shortTextSchema },
								ui: { width: 4 },
							}),
							field.text("essentialLabel", {
								details: {
									label: copy("admin:plugin.cookies.fields.essentialLabel"),
									placeholder: policyDefaults.essentialLabel,
								},
								localized: true,
								validation: { schema: shortTextSchema },
								ui: { width: 4 },
							}),
						],
					}),
					messages("preferencesMessages", [
						message("savedMessage"),
						message("updatedMessage"),
					]),
				],
			}),
			field.tab("declarations", {
				details: { label: copy("admin:plugin.cookies.tabs.declarations") },
				fields: [
					field.text("consentVersion", {
						details: {
							label: copy("admin:plugin.cookies.fields.consentVersion"),
							description: copy("admin:plugin.cookies.version.description"),
						},
						localized: false,
						default: "1",
						validation: { schema: consentVersionSchema, required: true },
						ui: { width: 4 },
					}),
					field.repeater("categories", {
						details: { label: copy("admin:plugin.cookies.fields.categories") },
						validation: { maxGroups: MAX_CATEGORIES },
						fields: [
							field.text("key", {
								details: {
									label: copy("admin:plugin.cookies.fields.key"),
									description: copy("admin:plugin.cookies.key.description"),
								},
								localized: false,
								validation: { schema: categoryKeySchema, required: true },
								ui: { width: 6 },
							}),
							field.text("label", {
								details: { label: copy("admin:plugin.cookies.fields.label") },
								localized: true,
								validation: { schema: shortTextSchema },
								ui: { width: 6 },
							}),
							field.textarea("description", {
								details: {
									label: copy("admin:plugin.cookies.fields.description"),
								},
								localized: true,
								validation: { schema: mediumTextSchema },
							}),
							field.repeater("cookies", {
								details: { label: copy("admin:plugin.cookies.fields.cookies") },
								validation: { maxGroups: MAX_COOKIES_PER_CATEGORY },
								fields: [
									field.text("name", {
										details: {
											label: copy("admin:plugin.cookies.fields.name"),
										},
										localized: false,
										validation: { schema: shortTextSchema, required: true },
										ui: { width: 4 },
									}),
									field.text("provider", {
										details: {
											label: copy("admin:plugin.cookies.fields.provider"),
										},
										localized: true,
										validation: { schema: mediumTextSchema },
										ui: { width: 4 },
									}),
									field.text("duration", {
										details: {
											label: copy("admin:plugin.cookies.fields.duration"),
										},
										localized: true,
										validation: { schema: shortTextSchema },
										ui: { width: 4 },
									}),
									field.textarea("purpose", {
										details: {
											label: copy("admin:plugin.cookies.fields.purpose"),
										},
										localized: true,
										validation: { schema: mediumTextSchema },
									}),
								],
							}),
						],
					}),
				],
			}),
		],
	});

export default settingsCollection;
