import { describe, expect, test } from "vitest";
import type { FormField, Form } from "../types.js";
import renderForm from "./render-form.js";

const field = (
	given: Partial<FormField> & Pick<FormField, "name">,
): FormField => ({
	type: "text",
	control: "text",
	label: given.name,
	required: false,
	width: 12,
	help: null,
	placeholder: null,
	defaultValue: null,
	settings: {},
	...given,
});

const form = (given: Partial<Form> = {}): Form => ({
	key: "contact",
	name: "Contact",
	fields: [],
	submitLabel: "Send",
	confirmation: { type: "message", message: "Thanks" },
	action: "https://cms.example.com/api/v1/content/e/forms/contact/submit",
	honeypot: "_gotcha",
	captcha: null,
	...given,
});

describe("renderForm", () => {
	test("escapes everything that comes from the form", () => {
		const html = renderForm(
			form({
				submitLabel: "<b>Go</b>",
				fields: [
					field({
						name: "name",
						label: '"><script>alert(1)</script>',
						placeholder: '" onfocus="alert(1)',
						help: "<img src=x>",
					}),
				],
			}),
		);

		expect(html).not.toContain("<script>");
		expect(html).not.toContain("<img");
		expect(html).not.toContain("<b>Go</b>");
		expect(html).toContain('placeholder="&quot; onfocus=&quot;alert(1)"');
	});

	test("says what each part is through data attributes, with no styles or scripts", () => {
		const html = renderForm(
			form({
				fields: [
					field({ name: "first", width: 6, required: true }),
					field({ name: "email", control: "email", width: 6 }),
				],
			}),
		);

		expect(html).not.toMatch(/<style|<script|class=|style=/);
		expect(html).toContain(
			'<div data-form--field="first"><label for="contact-first">',
		);
		expect(html).toContain(
			'<input id="contact-first" name="first" required type="text">',
		);
		expect(html).toContain(
			'<p id="contact-first-error" data-form--error="first" hidden></p>',
		);
		//* shown to sighted people, while screen readers read `required`
		expect(html).toContain('first <span aria-hidden="true">*</span></label>');
		expect(html).toContain('autocomplete="email"');
		expect(html).toContain('type="email"');
	});

	test("lets number fields take decimals unless they set a step", () => {
		const number = (settings: Record<string, unknown>) =>
			renderForm(
				form({
					fields: [field({ name: "amount", control: "number", settings })],
				}),
			);

		expect(number({ min: 0 })).toContain('min="0" step="any"');
		expect(number({ step: 5 })).toContain('step="5"');
	});

	test("draws choices as a labelled group, and files as a multipart form", () => {
		const html = renderForm(
			form({
				fields: [
					field({
						name: "plan",
						control: "radio",
						settings: { options: [{ label: "Free", value: "free" }] },
					}),
					field({
						name: "cv",
						control: "file",
						settings: { accept: "pdf, .PNG", maxFiles: 2 },
					}),
				],
			}),
		);

		expect(html).toContain("<fieldset");
		expect(html).toContain(
			'<input id="contact-plan-0" type="radio" name="plan" value="free">',
		);
		expect(html).toContain('enctype="multipart/form-data"');
		expect(html).toContain('accept=".pdf,.png" multiple');
	});

	test("writes the limits the server checks, for a script to check before sending", () => {
		const html = renderForm(
			form({
				fields: [
					field({
						name: "topics",
						control: "checkboxes",
						required: true,
						settings: { options: [{ label: "Sales", value: "sales" }] },
					}),
					field({
						name: "cv",
						control: "file",
						settings: { maxFiles: 3, maxSizeMb: 2 },
					}),
				],
			}),
		);

		expect(html).toContain(
			'<fieldset data-form--field="topics" data-form--min-checked="1">',
		);
		expect(html).toContain(
			'multiple data-form--max-files="3" data-form--max-size="2097152">',
		);
	});

	test("keeps hidden fields out of the layout, and hides the honeypot", () => {
		const html = renderForm(
			form({
				fields: [
					field({ name: "source", control: "hidden", defaultValue: "ad" }),
				],
			}),
		);

		expect(html).toContain('<input type="hidden" name="source" value="ad">');
		expect(html).not.toContain('data-form--field="source"');
		expect(html).toContain("<div data-form--honeypot hidden>");
		expect(html).toContain('name="_gotcha" tabindex="-1" autocomplete="off"');
	});

	test("adds the attributes asked for to each part, by field where they take a function", () => {
		const html = renderForm(
			form({
				fields: [
					field({ name: "first", width: 6, help: "As on your card" }),
					field({
						name: "plan",
						control: "radio",
						settings: { options: [{ label: "Free", value: "free" }] },
					}),
				],
			}),
			{
				attributes: {
					form: { class: "form" },
					fields: { class: "grid" },
					field: (formField) => ({ class: `span-${formField.width}` }),
					label: { class: "label" },
					labelText: (formField) => ({ "data-text": formField.name }),
					help: { class: "help" },
					option: (option) => ({ "data-choice": option.value }),
					submit: { class: "button" },
				},
			},
		);

		expect(html).toMatch(/^<form [^>]* class="form">/);
		expect(html).toContain(
			'<div class="grid"><div data-form--field="first" class="span-6">',
		);
		expect(html).toContain(
			'<label for="contact-first" class="label"><span data-text="first">first</span></label>',
		);
		expect(html).toContain('<p id="contact-first-help" class="help">');
		expect(html).toContain('<legend class="label">');
		expect(html).toContain('<label for="contact-plan-0" data-choice="free">');
		expect(html).toContain('<button type="submit" class="button">');
	});

	test("shows the form's message in its place once it is sent", () => {
		const html = renderForm(form(), { status: "sent" });

		expect(html).toBe(
			'<div id="form-contact" data-form--sent role="status" tabindex="-1"><p>Thanks</p></div>',
		);
	});

	test("holds its confirmation for a script to show once it is sent", () => {
		const redirect = renderForm(
			form({
				confirmation: { type: "redirect", url: "https://example.com/thanks" },
			}),
		);

		expect(renderForm(form())).toMatch(
			/<\/button><div data-form--sent hidden><p>Thanks<\/p><\/div><\/form>$/,
		);
		expect(redirect).toContain(
			'data-form="contact" data-form--redirect="https://example.com/thanks">',
		);
		expect(redirect).not.toContain("data-form--sent");
	});

	test("marks the captcha widget for the adapters it knows, by their public values", () => {
		const captcha = (adapter: string, client: Record<string, string>) =>
			renderForm(
				form({
					captcha: {
						adapter,
						client,
						action: "form_submit",
						field: "_captcha",
					},
				}),
			);

		expect(
			captcha("cloudflare-turnstile", {
				siteKey: "key",
				size: "flexible",
				appearance: "always",
			}),
		).toContain(
			'<div data-form--captcha="turnstile" data-sitekey="key" data-action="form_submit" data-response-field-name="_captcha" data-size="flexible" data-appearance="always"></div><p data-form--error="_captcha" hidden></p><button',
		);
		expect(
			captcha("google-recaptcha", { siteKey: "key", mode: "score" }),
		).toContain(
			'<div data-form--captcha="recaptcha" data-sitekey="key" data-action="form_submit" data-response-field-name="_captcha" data-enterprise data-score></div>',
		);
		expect(
			captcha("google-recaptcha", { siteKey: "key", mode: "checkbox" }),
		).not.toContain("data-score");
		expect(captcha("other", { siteKey: "key" })).not.toContain(
			"data-form--captcha",
		);
	});

	test("draws fields with markup of their own by type, keeping their parts", () => {
		const html = renderForm(
			form({
				fields: [
					field({ name: "stars", type: "rating", control: "number" }),
					field({ name: "first" }),
				],
			}),
			{
				renderers: {
					rating: (_field, parts) =>
						`<div${parts.wrapper}><span id="${parts.id}">${parts.label}</span>${parts.error}</div>`,
					text: (_field, parts) => `<section>${parts.html()}</section>`,
				},
			},
		);

		expect(html).toContain(
			'<div data-form--field="stars"><span id="contact-stars">stars</span><p id="contact-stars-error" data-form--error="stars" hidden></p></div>',
		);
		expect(html).toContain('<section><div data-form--field="first"');
	});

	test("prompts with the label when a dropdown has no placeholder", () => {
		const html = renderForm(
			form({
				fields: [field({ name: "topic", label: "Topic", control: "select" })],
			}),
		);

		expect(html).toContain('<option value="">Topic</option>');
	});
});
