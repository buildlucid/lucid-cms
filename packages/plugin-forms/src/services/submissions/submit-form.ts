import { copy, serviceWrapper } from "@lucidcms/core";
import { createToolkit } from "@lucidcms/core/toolkit";
import type { ServiceFn } from "@lucidcms/core/types";
import { spam } from "../../constants.js";
import hookEvents from "../../hook-events/index.js";
import type { FormSubmitInput, FormSubmitResult } from "../../types.js";
import getFormSettings from "../forms/get-form-settings.js";
import resolveFormLocale from "../forms/resolve-form-locale.js";
import type { FormsPluginOptionsInternal } from "../parse-plugin-options.js";
import isEmpty from "./is-empty.js";
import storeSubmission from "./store-submission.js";
import validateFiles from "./validate-files.js";
import validateValues from "./validate-values.js";
import wordError from "./word-error.js";

/**
 * Checks honeypot, values and then single-use captcha tokens before `beforeSubmit` and storage.
 * Returns success for honeypot submissions without storing them.
 */
const submitForm: ServiceFn<
	[
		{
			options: FormsPluginOptionsInternal;
			input: FormSubmitInput;
			/** Refuse versions websites aren't given, as the public routes do. */
			publicOnly: boolean;
		},
	],
	FormSubmitResult
> = async (context, data) => {
	const { options, input } = data;

	const formRes = await getFormSettings(context, {
		options,
		input: { key: input.key, locale: input.locale, version: input.version },
		publicOnly: data.publicOnly,
		documents: createToolkit(context).documents,
	});
	if (formRes.error) return formRes;
	if (formRes.data === null) {
		return {
			error: {
				type: "basic",
				status: 404,
				code: "not_found",
				name: copy("server:plugin.forms.not.found.name"),
				message: copy("server:plugin.forms.not.found"),
			},
			data: undefined,
		};
	}
	const form = formRes.data;

	if (form.honeypot && !isEmpty(input.values[spam.honeypot])) {
		return {
			error: undefined,
			data: { confirmation: form.confirmation, submissionId: null },
		};
	}

	const checked = await validateValues(form, options.fieldTypes, input.values);
	const files = validateFiles(
		form,
		input.files ?? {},
		context.config.media.limits.uploadBytes,
	);
	const fieldErrors = { ...checked.errors, ...files.errors };
	if (Object.keys(fieldErrors).length > 0) {
		//* worded in the locale the form was read in, falling back as its own text does
		const locale = resolveFormLocale(context, form.source, input.locale);

		return {
			error: {
				type: "validation",
				status: 400,
				message: copy("server:plugin.forms.submit.invalid"),
				errors: Object.fromEntries(
					Object.entries(fieldErrors).map(([key, error]) => [
						key,
						{
							code: error.code,
							message: copy.literal(wordError(error, options.messages, locale)),
						},
					]),
				),
			},
			data: undefined,
		};
	}

	if (form.captcha && context.captcha !== null) {
		const verified = await createToolkit(context).captcha.verify({
			token: input.captchaToken,
			action: spam.captchaAction,
		});
		if (verified.error) {
			//* Attach the error to the captcha field so it appears beside the widget.
			return {
				error: {
					...verified.error,
					errors: {
						[spam.captchaField]: {
							code: verified.error.code,
							message: verified.error.message,
						},
					},
				},
				data: undefined,
			};
		}
	}

	const before = await hookEvents.execute(context, "beforeSubmit", {
		meta: { form },
		data: { values: checked.values },
	});
	if (before.error) return before;

	//* isolated, so a failure undoes all of it even inside a transaction the caller goes on to commit
	return serviceWrapper(storeSubmission, {
		transaction: true,
		isolate: true,
	})(context, {
		form,
		values: before.data.values,
		accepted: files.accepted,
	});
};

export default submitForm;
