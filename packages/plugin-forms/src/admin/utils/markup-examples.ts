/** How a site draws the form on the server, in a site plugin template or anywhere with the toolkit. */
export const drawExample = (key: string) =>
	`
// In a site plugin template, with formsSite() in its kiln.extensions
{{ form("${key}") }}

// Anywhere else, from the form toolkit.forms.get or the content API returns
import { renderForm } from "@lucidcms/forms/browser";

const { data: form } = await toolkit.forms.get({ key: "${key}" });
const html = form ? renderForm(form) : "";

// Your own classes on each part, such as each field's width out of 12 columns
const widths = { 12: "col-span-12", 8: "col-span-8", 6: "col-span-6", 4: "col-span-4", 3: "col-span-3" };

formsSite({
	attributes: {
		fields: { class: "grid grid-cols-12 gap-4" },
		field: (field) => ({ class: widths[field.width] }),
	},
});
`.trim();

const extensionMarkers = {
	turnstile: 'data-form--captcha="turnstile"',
	recaptcha: 'data-form--captcha="recaptcha"',
};

/** Generates a `@lucidclient/forms` setup example with the required captcha extensions. */
export const sendExample = (html: string) => {
	const needed = Object.entries(extensionMarkers)
		.filter(([, marker]) => html.includes(marker))
		.map(([name]) => name);
	const imports = needed.map(
		(name) => `import { ${name} } from "@lucidclient/forms/${name}";\n`,
	);
	const init =
		needed.length > 0
			? `forms.init({ extensions: [${needed.join(", ")}] });`
			: "forms.init();";

	return `import forms from "@lucidclient/forms";\n${imports.join("")}\n${init}`;
};
