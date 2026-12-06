import type { ServiceFn } from "@lucidcms/core/types";
import { routes, spam } from "../../constants.js";
import type { FormSettings, Form } from "../../types.js";
import type { FormsPluginOptionsInternal } from "../parse-plugin-options.js";
import resolveMaxBytes from "../submissions/resolve-max-bytes.js";
import isPublicVersion from "./is-public-version.js";
import { signVersion } from "./version-token.js";

/**
 * Keeps the parts of a form a website needs to draw and send it, leaving out recipients and what
 * happens to submissions, and adds where to post and what a captcha widget needs.
 */
const toForm: ServiceFn<
	[
		{
			options: FormsPluginOptionsInternal;
			form: FormSettings;
			locale?: string;
			version?: string;
		},
	],
	Form
> = async (context, data) => {
	const { form } = data;
	const { builder } = data.options;
	const action = new URL(
		`${routes.contentPrefix}${routes.content}/${form.key}/submit`,
		context.config.url,
	);
	//* sent with the same locale it was read in, so its message, emails and stored labels match what the visitor saw
	if (data.locale !== undefined) action.searchParams.set("locale", data.locale);
	//* and from the same environment, which its submission records
	if (
		data.version !== undefined &&
		form.source === "collection" &&
		builder !== false
	) {
		action.searchParams.set("version", data.version);
		//* a version websites aren't given, such as a site on latest, is only sent with proof server code read it
		if (!isPublicVersion(builder, data.version)) {
			action.searchParams.set(
				"token",
				signVersion(context, { key: form.key, version: data.version }),
			);
		}
	}
	const captcha: Form["captcha"] =
		form.captcha && context.captcha
			? {
					adapter: context.captcha.key,
					client: context.captcha.client ?? {},
					action: spam.captchaAction,
					field: spam.captchaField,
				}
			: null;

	return {
		error: undefined,
		data: {
			key: form.key,
			label: form.label,
			//* so websites can check files against the limit the server checks them against
			fields: form.fields.map((formField) =>
				formField.control === "file"
					? {
							...formField,
							maxBytes: resolveMaxBytes(
								formField,
								context.config.media.limits.uploadBytes,
							),
						}
					: formField,
			),
			submitLabel: form.submitLabel,
			confirmation: form.confirmation,
			action: action.toString(),
			honeypot: form.honeypot ? spam.honeypot : null,
			captcha,
		},
	};
};

export default toForm;
