import { defineCollection } from "@lucidcms/core";
import type { CollectionLocalizationConfig } from "@lucidcms/core/types";
import { expect, test } from "vitest";
import { FORMS_COLLECTION_KEY } from "../../constants.js";
import resolveBuilderLocale from "./resolve-builder-locale.js";

test("reads a builder form in the locale its collection really has, so its errors are worded to match", () => {
	const context = (localized: CollectionLocalizationConfig) =>
		({
			config: {
				localization: {
					locales: [{ code: "en" }, { code: "fr" }, { code: "de" }],
					defaultLocale: "en",
				},
				collections: [
					defineCollection({
						key: FORMS_COLLECTION_KEY,
						mode: "multiple",
						localized,
						details: { labels: { singular: "Form", plural: "Forms" } },
					}),
				],
			},
		}) as never;

	expect(resolveBuilderLocale(context(true), "fr")).toEqual({
		current: "fr",
		default: "en",
	});
	//* a locale the collection doesn't have reads in the collection's own default
	expect(
		resolveBuilderLocale(
			context({ locales: ["fr"], defaultLocale: "fr" }),
			"de",
		),
	).toEqual({ current: "fr", default: "fr" });
	//* forms that aren't translated are in the project's default language whatever is asked for
	expect(resolveBuilderLocale(context(false), "fr")).toEqual({
		current: undefined,
		default: "en",
	});
});
