import { createMemo, createRoot, createSignal, flush } from "solid-js";
import { expect, test } from "vitest";
import siteStore from "@/store/siteStore/siteStore";
import { useSiteUrl } from "./useSiteUrl";

test("follows the site URL the settings response brings, after components read it", () => {
	const { host, dispose } = createRoot((dispose) => {
		const siteUrl = useSiteUrl();
		const host = createMemo(() => {
			const url = siteUrl();
			return url ? new URL(url).host : null;
		});
		return { host, dispose };
	});
	expect(host()).toBeNull();

	siteStore.setSite({ url: "https://example.com/", locales: {} });
	flush();

	expect(host()).toBe("example.com");
	dispose();
	siteStore.get.reset();
});

test("gives a locale's own URL, and the default locale's to locales without one", () => {
	const [locale, setLocale] = createSignal<string | null>("fr");
	const { siteUrl, dispose } = createRoot((dispose) => ({
		siteUrl: useSiteUrl(locale),
		dispose,
	}));
	siteStore.setSite({
		url: "https://example.com/",
		locales: { en: "https://example.com/", fr: "https://example.fr/" },
	});
	flush();
	expect(siteUrl()).toBe("https://example.fr/");

	setLocale("de");
	flush();
	expect(siteUrl()).toBe("https://example.com/");
	setLocale(null);
	flush();
	expect(siteUrl()).toBe("https://example.com/");
	dispose();
	siteStore.get.reset();
});
