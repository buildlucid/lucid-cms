import { defineSeed, LucidError } from "@lucidcms/core";

/** Cookie settings for trying the banner on the site, in English and French. Skipped once the settings exist. */
const cookiesSeed = defineSeed({
	run: async ({ toolkit }) => {
		const existing = await toolkit.documents.getSingle({
			collectionKey: "cookie-settings",
			version: "latest",
		});
		if (existing.data) return;

		const created = await toolkit.documents.createSingle({
			collectionKey: "cookie-settings",
			actor: { type: "system" },
			data: {
				fields: {
					consentVersion: "1",
					bannerDescription: {
						en: "We use essential cookies to run this site, and optional ones to understand how it's used.",
						fr: "Nous utilisons des cookies essentiels au fonctionnement du site, et des cookies facultatifs pour comprendre son utilisation.",
					},
					policyUrl: { en: "/en/lab", fr: "/fr/lab" },
					categories: [
						{
							fields: {
								key: "essential",
								label: { en: "Essential", fr: "Essentiels" },
								description: {
									en: "Remember your cookie choices.",
									fr: "Mémorisent vos choix de cookies.",
								},
								cookies: [
									{
										fields: {
											name: "CookieController",
											provider: { en: "This site", fr: "Ce site" },
											duration: { en: "180 days", fr: "180 jours" },
										},
									},
								],
							},
						},
						{
							fields: {
								key: "analytics",
								label: { en: "Analytics", fr: "Statistiques" },
								description: {
									en: "Count visits and see which pages people use.",
									fr: "Comptent les visites et les pages consultées.",
								},
								cookies: [
									{
										fields: {
											name: "_ga",
											provider: {
												en: "Google Analytics",
												fr: "Google Analytics",
											},
											duration: { en: "2 years", fr: "2 ans" },
										},
									},
								],
							},
						},
					],
				},
			},
		});
		if (created.error) throw new LucidError(created.error);
	},
});

export default cookiesSeed;
