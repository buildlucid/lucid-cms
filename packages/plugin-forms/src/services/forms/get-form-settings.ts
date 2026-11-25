import type { ServiceFn, Toolkit } from "@lucidcms/core/types";
import type { FormSettings, FormReadInput } from "../../types.js";
import type { FormsPluginOptionsInternal } from "../parse-plugin-options.js";
import localizeEmails from "./localize-emails.js";
import type { FormLocale } from "./localize-text.js";
import readCollectionForm from "./read-collection-form.js";
import resolveFormLocale from "./resolve-form-locale.js";

/**
 * Applies submission storage, file and notification settings. Without the submissions
 * collection, forms do not store, accept files or notify users. Appends plugin emails in the
 * form locale.
 */
const applyOptions = (
	form: FormSettings,
	options: FormsPluginOptionsInternal,
	locale: FormLocale,
): FormSettings => {
	const stores = options.submissions !== false;
	const store = form.store && stores;
	return {
		...form,
		store,
		notify: form.notify && stores,
		fields: store
			? form.fields
			: form.fields.filter((field) => field.control !== "file"),
		emails: [...form.emails, ...localizeEmails(options.emails, locale)],
	};
};

/**
 * Finds a form's settings by its key: one defined in code, or else one editors built. Holds email
 * recipients and storage settings, so it stays on the server. Null when neither has the key.
 */
const getFormSettings: ServiceFn<
	[
		{
			options: FormsPluginOptionsInternal;
			input: FormReadInput;
			/** Refuse versions websites aren't given, as the public routes do. */
			publicOnly: boolean;
			/** Reads a builder form's document, such as a site's, whose page cache then tracks it. */
			documents: Toolkit["documents"];
		},
	],
	FormSettings | null
> = async (context, data) => {
	const { options, input } = data;
	const locale = resolveFormLocale(context, "code", input.locale);
	const defined = options.readCodeForm(input.key, locale);
	if (defined) {
		return { error: undefined, data: applyOptions(defined, options, locale) };
	}
	if (options.builder === false) return { error: undefined, data: null };

	const built = await readCollectionForm(context, {
		options,
		builder: options.builder,
		key: input.key,
		locale: input.locale,
		version: input.version,
		publicOnly: data.publicOnly,
		documents: data.documents,
	});
	if (built.error) return built;
	if (built.data === null) return built;

	return {
		error: undefined,
		//* in the locale the form itself was read in, which the forms collection decides
		data: applyOptions(
			built.data,
			options,
			resolveFormLocale(context, "collection", input.locale),
		),
	};
};

export default getFormSettings;
