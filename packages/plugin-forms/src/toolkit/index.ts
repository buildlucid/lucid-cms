import {
	createToolkit,
	defineToolkit,
	runToolkitService,
} from "@lucidcms/core/toolkit";
import type { ToolkitContext } from "@lucidcms/core/types";
import { formReadInputSchema, formSubmitInputSchema } from "../schema/forms.js";
import getForm from "../services/forms/get-form.js";
import type { FormsPluginOptionsInternal } from "../services/parse-plugin-options.js";
import submitForm from "../services/submissions/submit-form.js";
import type { FormReadInput, FormSubmitInput } from "../types.js";

/**
 * Forms helpers bound to a context and the plugin's options. Server code may read a builder form
 * from any version. The public routes read through it too, with `publicOnly` on.
 */
const createFormsToolkit = (
	context: ToolkitContext,
	options: FormsPluginOptionsInternal,
	publicOnly = false,
) => ({
	/**
	 * Reads a form by its key, as websites draw and send it: its fields, where it posts and what a
	 * captcha widget needs, in the locale and version asked for. Leaves out recipients and other
	 * settings, so it is safe to send to a browser. Returns null when no form has the key. Pass the
	 * site's `documents` so its page cache tracks the read.
	 *
	 * @example
	 * ```ts
	 * const form = await toolkit.forms.getSingle({ key: "contact", locale: "fr" });
	 * ```
	 */
	getSingle: (
		input: FormReadInput,
		documents = createToolkit(context).documents,
	) =>
		runToolkitService({
			schema: formReadInputSchema,
			input,
			handler: (read) =>
				getForm(context, { options, input: read, publicOnly, documents }),
			name: { key: "plugin.forms.toolkit.error.name" },
			message: { key: "plugin.forms.toolkit.get.single.error.message" },
		}),
	/**
	 * Sends a form as its route does: the honeypot, validation and captcha, then files, emails,
	 * the stored submission and the notification. Refused answers come back in `error.errors`,
	 * by field key. The route's rate limit doesn't apply here, so limit your own endpoint.
	 *
	 * @example
	 * ```ts
	 * const sent = await toolkit.forms.submit({
	 * 	key: "contact",
	 * 	values: { name: "Ada", email: "ada@example.com", message: "Hello" },
	 * });
	 * if (sent.error) return sent.error.errors;
	 * ```
	 */
	submit: (input: FormSubmitInput) =>
		runToolkitService({
			schema: formSubmitInputSchema,
			input,
			handler: (submission) =>
				submitForm(context, { options, input: submission, publicOnly }),
			name: { key: "plugin.forms.toolkit.error.name" },
			message: { key: "plugin.forms.toolkit.submit.error.message" },
		}),
});

/** Forms helpers available on `toolkit.forms` when the forms plugin is configured. */
export type FormsToolkit = ReturnType<typeof createFormsToolkit>;

declare module "@lucidcms/core/types" {
	interface ToolkitServices {
		forms: FormsToolkit;
	}
}

/** Adds `toolkit.forms`, bound to these plugin options. */
const formsToolkit = (options: FormsPluginOptionsInternal) =>
	defineToolkit({
		key: "forms",
		create: ({ context }) => createFormsToolkit(context, options),
	});

export { createFormsToolkit };
export default formsToolkit;
