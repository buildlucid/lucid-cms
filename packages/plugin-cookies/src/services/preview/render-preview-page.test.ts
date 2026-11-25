import { expect, test } from "vitest";
import { policyDefaults } from "../../constants.js";
import renderPreviewPage from "./render-preview-page.js";

test("shows the banner, the preferences and the confirmation messages at once, with their edit marks", () => {
	const html = renderPreviewPage(
		{
			settings: {
				policy: {
					...policyDefaults,
					consentVersion: "1",
					detailsDescription: "",
					policyUrl: null,
					categories: [],
					locale: "fr",
					environment: "latest",
				},
				recording: null,
			},
			marks: {
				bannerTitle: { "data-lucid-edit": "title" },
				bannerDescription: {},
				detailsTitle: {},
				detailsDescription: {},
				action: () => ({}),
				policyLink: {},
				essential: {},
				category: () => ({}),
				categoryLabel: () => ({}),
				categoryDescription: () => ({}),
				cookie: () => ({}),
				trigger: {},
			},
			messages: [
				{
					text: "You chose <all>.",
					attributes: { "data-lucid-edit": "message" },
				},
			],
		},
		{
			locale: "fr",
			theme: "dark",
			captions: {
				banner: "Banner",
				details: "Preferences",
				trigger: "Reopen",
				messages: "Messages",
			},
		},
	);

	expect(html).toContain('<html lang="fr" data-theme="dark">');
	//* both drawn open, as nothing on the preview shows them
	expect(html).toContain('<section data-banner data-caption="Banner">');
	expect(html).toContain(
		'<dialog data-details open data-caption="Preferences">',
	);
	expect(html).toContain('<h2 data-lucid-edit="title">Cookie preferences</h2>');
	expect(html).toContain(
		'<ul data-messages data-caption="Messages"><li data-lucid-edit="message">You chose &lt;all&gt;.</li></ul>',
	);
	expect(html).toContain('<script src="/api/v1/cookies/preview.js"></script>');
});
