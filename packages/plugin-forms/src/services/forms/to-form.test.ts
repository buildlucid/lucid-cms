import { expect, test } from "vitest";
import parsePluginOptions from "../parse-plugin-options.js";
import toForm from "./to-form.js";
import { isVersionToken } from "./version-token.js";

test("posts a form back to the version it was read from, with a token when websites aren't given that version", async () => {
	const context = {
		config: {
			url: "https://cms.example.com",
			secrets: { encryption: "a".repeat(64) },
			media: { limits: { uploadBytes: 1024 } },
			collections: [],
			localization: { locales: [], defaultLocale: "en" },
		},
		captcha: null,
	} as never;
	const options = parsePluginOptions({
		builder: {
			publishing: {
				environments: [{ key: "production", label: "Production" }],
			},
		},
	});
	const action = async (version: string) => {
		const form = await toForm(context, {
			options,
			form: {
				key: "contact",
				label: "Contact",
				source: "collection",
				fields: [],
				submitLabel: "Send",
				confirmation: { type: "message", message: "Thanks" },
				environment: null,
				store: true,
				retentionDays: null,
				notify: true,
				captcha: true,
				honeypot: true,
				emails: [],
			},
			version,
		});
		return new URL(form.data?.action ?? "").searchParams;
	};

	const published = await action("production");
	expect(published.get("version")).toBe("production");
	expect(published.has("token")).toBe(false);

	//* a site on latest shows unpublished forms, which only post with proof server code read them
	const latest = await action("latest");
	const token = latest.get("token") ?? "";
	expect(
		isVersionToken(context, { key: "contact", version: "latest", token }),
	).toBe(true);
	expect(
		isVersionToken(context, { key: "other", version: "latest", token }),
	).toBe(false);
	expect(
		isVersionToken(context, { key: "contact", version: "staging", token }),
	).toBe(false);
});
