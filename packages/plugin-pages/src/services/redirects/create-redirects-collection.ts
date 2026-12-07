import { copy, defineCollection, field } from "@lucidcms/core";
import z from "zod";
import {
	REDIRECTS_COLLECTION_KEY,
	redirectFields,
	redirectStatusCodes,
	redirectTargetTypes,
} from "../../constants.js";
import type { RedirectsConfig } from "../../types/types.js";

const sourcePathSchema = z
	.string()
	.trim()
	.min(1, "Enter the old website path.")
	.refine((value) => value.startsWith("/"), {
		message: "The old website path must begin with a slash.",
	})
	.refine((value) => !value.includes("?") && !value.includes("#"), {
		message: "Enter the path only, without a query string.",
	});

const targetUrlSchema = z
	.string()
	.trim()
	.min(1, "Enter where visitors should be sent.")
	.superRefine((value, context) => {
		if (value.startsWith("/")) return;

		try {
			const parsed = new URL(value);
			if (parsed.protocol === "http:" || parsed.protocol === "https:") return;
		} catch {
			// The issue below provides the field-facing validation message.
		}

		context.addIssue({
			code: "custom",
			message:
				"Enter an address on this website beginning with a slash, or a full address beginning with http:// or https://.",
		});
	});

const statusCodeLabels: Record<(typeof redirectStatusCodes)[number], string> = {
	"301": "Permanent (301) — recommended",
	"302": "Temporary (302)",
	"307": "Temporary, keep request method (307)",
	"308": "Permanent, keep request method (308)",
};

/** Creates the redirects collection, where editors send old paths to pages or other websites. */
const createRedirectsCollection = (config: RedirectsConfig) => {
	const collection = defineCollection({
		key: REDIRECTS_COLLECTION_KEY,
		mode: "multiple",
		group: config.group ?? {
			key: REDIRECTS_COLLECTION_KEY,
			label: copy("admin:plugin.pages.redirects.collection.name", {
				defaultMessage: "Redirects",
			}),
		},
		details: {
			labels: {
				singular: copy(
					"admin:plugin.pages.redirects.collection.singular.name",
					{
						defaultMessage: "Redirect",
					},
				),
				plural: copy("admin:plugin.pages.redirects.collection.name", {
					defaultMessage: "Redirects",
				}),
			},
			description: copy("admin:plugin.pages.redirects.collection.summary", {
				defaultMessage:
					"Send visitors from an old or incorrect web address to the right content or another website.",
			}),
		},
		localized: false,
		revisions: true,
		autoSave: false,
		orderable: false,
		publishing: {
			environments: config.environments,
			scheduling: false,
		},
	});

	if (config.hasLocaleField) {
		collection.insertFields([
			field.select(redirectFields.locale, {
				details: {
					label: copy("admin:plugin.pages.redirects.fields.locale.label", {
						defaultMessage: "Language",
					}),
				},
				options: config.locales.map((locale) => ({
					label: locale.label,
					value: locale.code,
				})),
				default: config.defaultLocale ?? undefined,
				index: true,
				validation: { required: true },
				ui: { width: 6 },
				showInList: true,
			}),
		]);
	}

	collection.insertFields([
		field.text(redirectFields.from, {
			details: {
				label: copy("admin:plugin.pages.redirects.fields.from.label", {
					defaultMessage: "Redirect from",
				}),
				description: copy("admin:plugin.pages.redirects.fields.from.summary", {
					defaultMessage:
						"Enter the old path, starting with a slash. For example, /old-page.",
				}),
				placeholder: "/old-page",
			},
			localized: false,
			index: true,
			validation: {
				required: true,
				schema: sourcePathSchema,
			},
			ui: { width: 12 },
			useAsLabel: true,
			showInList: true,
		}),
	]);

	collection.insertFields([
		field.select(redirectFields.targetType, {
			details: {
				label: copy("admin:plugin.pages.redirects.fields.target.type.label", {
					defaultMessage: "Redirect to",
				}),
			},
			options: [
				{
					label: copy("admin:plugin.pages.redirects.target.type.document", {
						defaultMessage: "Existing content",
					}),
					value: redirectTargetTypes.document,
				},
				{
					label: copy("admin:plugin.pages.redirects.target.type.url", {
						defaultMessage: "A web address",
					}),
					value: redirectTargetTypes.url,
				},
			],
			default: redirectTargetTypes.document,
			index: true,
			validation: { required: true },
			ui: { width: 6 },
			showInList: true,
		}),
		field.select(redirectFields.statusCode, {
			details: {
				label: copy("admin:plugin.pages.redirects.fields.status.code.label", {
					defaultMessage: "Redirect type",
				}),
				description: copy(
					"admin:plugin.pages.redirects.fields.status.code.summary",
					{
						defaultMessage:
							"Use Permanent (301) for most redirects. Use a temporary redirect if the old page will return.",
					},
				),
			},
			options: redirectStatusCodes.map((statusCode) => ({
				label: copy(`admin:plugin.pages.redirects.status.code.${statusCode}`, {
					defaultMessage: statusCodeLabels[statusCode],
				}),
				value: statusCode,
			})),
			default: "301",
			index: true,
			validation: { required: true },
			ui: { width: 6 },
			showInList: true,
		}),
		field.relation(redirectFields.targetDocument, {
			collection: config.collections.map((collection) => collection.key),
			details: {
				label: copy(
					"admin:plugin.pages.redirects.fields.target.document.label",
					{
						defaultMessage: "Destination content",
					},
				),
				description: copy(
					"admin:plugin.pages.redirects.fields.target.document.summary",
					{
						defaultMessage:
							"The redirect follows this content if its web address changes.",
					},
				),
			},
			localized: false,
			multiple: false,
			validation: { required: true },
			ui: {
				width: 12,
				condition: {
					all: [
						{
							field: redirectFields.targetType,
							operator: "equals",
							value: redirectTargetTypes.document,
						},
					],
				},
			},
			showInList: true,
		}),
		field.text(redirectFields.targetUrl, {
			details: {
				label: copy("admin:plugin.pages.redirects.fields.target.url.label", {
					defaultMessage: "Destination web address",
				}),
				description: copy(
					"admin:plugin.pages.redirects.fields.target.url.summary",
					{
						defaultMessage:
							"Enter a path on this website, such as /new-page, or a full web address, such as https://example.com.",
					},
				),
				placeholder: "/new-page",
			},
			localized: false,
			validation: {
				required: true,
				schema: targetUrlSchema,
			},
			ui: {
				width: 12,
				condition: {
					all: [
						{
							field: redirectFields.targetType,
							operator: "equals",
							value: redirectTargetTypes.url,
						},
					],
				},
			},
			showInList: true,
		}),
	]);

	return collection;
};

export default createRedirectsCollection;
