import { z } from "@lucidcms/core";
import {
	MAX_CATEGORIES,
	MAX_COOKIES_PER_CATEGORY,
	policyDefaults,
} from "../constants.js";
import isSafeLink from "../shared/is-safe-link.js";
import type { CookiePolicy, CookieSettingsInput } from "../types.js";

export const categoryKeySchema = z
	.string()
	.trim()
	.regex(/^[a-z][a-z0-9_-]{0,47}$/);

export const consentVersionSchema = z
	.string()
	.trim()
	.regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,39}$/);

export const shortTextSchema = z.string().trim().min(1).max(100);
export const mediumTextSchema = z.string().trim().max(240);
export const longTextSchema = z.string().trim().max(1000);

export const policyUrlSchema = z
	.string()
	.trim()
	.max(500)
	.refine(
		(value) => value === "" || isSafeLink(value),
		"Enter a site-relative path or an HTTP(S) URL.",
	);

/** Empty or missing text reads as the fallback, so a new settings document still draws a usable banner. */
const text = (schema: z.ZodString, fallback = "") =>
	schema
		.or(z.literal(""))
		.nullish()
		.transform((value) => value || fallback);

const cookieSchema = z.object({
	name: shortTextSchema,
	provider: text(mediumTextSchema),
	purpose: text(mediumTextSchema),
	duration: text(shortTextSchema),
});

const categorySchema = z
	.object({
		key: categoryKeySchema,
		label: text(shortTextSchema),
		description: text(mediumTextSchema),
		cookies: z
			.array(cookieSchema)
			.max(MAX_COOKIES_PER_CATEGORY)
			.nullish()
			.transform((value) => value ?? []),
	})
	.transform((category) => ({
		...category,
		label: category.label || category.key,
	}));

/** The settings document's fields, as the banner and the consent record read them. */
const policyFieldsSchema = z.object({
	consentVersion: consentVersionSchema,
	bannerTitle: text(shortTextSchema, policyDefaults.bannerTitle),
	bannerDescription: text(longTextSchema, policyDefaults.bannerDescription),
	detailsTitle: text(shortTextSchema, policyDefaults.detailsTitle),
	detailsDescription: text(longTextSchema),
	acceptLabel: text(shortTextSchema, policyDefaults.acceptLabel),
	rejectLabel: text(shortTextSchema, policyDefaults.rejectLabel),
	detailsLabel: text(shortTextSchema, policyDefaults.detailsLabel),
	saveLabel: text(shortTextSchema, policyDefaults.saveLabel),
	closeLabel: text(shortTextSchema, policyDefaults.closeLabel),
	essentialLabel: text(shortTextSchema, policyDefaults.essentialLabel),
	policyLabel: text(shortTextSchema, policyDefaults.policyLabel),
	acceptedMessage: text(mediumTextSchema, policyDefaults.acceptedMessage),
	rejectedMessage: text(mediumTextSchema, policyDefaults.rejectedMessage),
	savedMessage: text(mediumTextSchema, policyDefaults.savedMessage),
	updatedMessage: text(mediumTextSchema, policyDefaults.updatedMessage),
	policyUrl: policyUrlSchema.nullish().transform((value) => value || null),
	categories: z
		.array(categorySchema)
		.max(MAX_CATEGORIES)
		.refine(
			(categories) =>
				new Set(categories.map(({ key }) => key)).size === categories.length,
			"Cookie category keys must be unique.",
		)
		.nullish()
		.transform((value) => value ?? []),
});

export const cookiePolicySchema = policyFieldsSchema.extend({
	locale: z.string().min(1).max(50).nullable(),
	environment: z.string().min(1).max(100),
}) satisfies z.ZodType<CookiePolicy>;

export const settingsInputSchema = z.object({
	locale: z.string().min(1).max(50).optional(),
	version: z.string().min(1).max(100).optional(),
}) satisfies z.ZodType<CookieSettingsInput>;
