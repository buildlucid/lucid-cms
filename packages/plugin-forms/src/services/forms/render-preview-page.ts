import { previewScripts } from "@lucidcms/client/contract";
import { routes } from "../../constants.js";
import escapeHtml from "../../shared/escape-html.js";
import renderForm, {
	fieldPartAttributes,
	type FormPartAttributes,
} from "../../shared/render-form.js";
import type { PreviewForm } from "./read-preview-form.js";

/** The preview's colours in the admin's dark theme. */
const darkColours =
	"color-scheme:dark;--text:oklch(93.5% 0 0);--muted:oklch(70.576% 0 0);--surface:oklch(14.479% 0 0);--field:oklch(19.5% 0 0);--line:oklch(100% 0 0 / 0.12);--required:oklch(66.955% 0.19822 24.203);--button:oklch(93.5% 0 0);--button-text:oklch(14.479% 0 0)";

/**
 * Preview-only styles for controls and the 12-column field grid. Dark with the admin's dark theme,
 * or the device's when the page isn't given one.
 */
const previewStyles = `
:root{color-scheme:light;--text:#18181b;--muted:#71717a;--surface:#fff;--field:#fff;--line:#d4d4d8;--required:#dc2626;--button:#18181b;--button-text:#fff}
:root[data-theme=dark]{${darkColours}}
@media (prefers-color-scheme:dark){:root:not([data-theme]){${darkColours}}}
*{box-sizing:border-box}
body{margin:0;padding:2rem;min-height:100vh;display:grid;align-content:center;font:16px/1.5 system-ui,sans-serif;color:var(--text);background:var(--surface)}
form{width:100%;max-width:44rem;margin:0 auto}
[data-fields]{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:1rem}
[data-form--field]{grid-column:span 12;min-width:0;margin:0;padding:0;border:0}
[data-width="8"]{grid-column:span 8}
[data-width="6"]{grid-column:span 6}
[data-width="4"]{grid-column:span 4}
[data-width="3"]{grid-column:span 3}
[data-form--field]>label,[data-form--field]>legend{display:block;font-size:.875rem;font-weight:500;margin-bottom:.375rem;padding:0}
[data-form--field] [aria-hidden=true]{color:var(--required)}
[data-form--field]>[data-option]{font-weight:400}
[data-form--field] input:not([type=checkbox]):not([type=radio]),[data-form--field] select,[data-form--field] textarea{width:100%;font:inherit;color:inherit;padding:.5rem .75rem;border:1px solid var(--line);border-radius:.5rem;background:var(--field)}
[data-help]{margin:.375rem 0 0;font-size:.8125rem;color:var(--muted)}
button[type=submit]{margin-top:1.25rem;font:inherit;font-weight:500;padding:.5rem 1.25rem;border:0;border-radius:.5rem;background:var(--button);color:var(--button-text)}
@media (max-width:40rem){[data-form--field]{grid-column:span 12}}
`.trim();

/** Adds preview styling attributes alongside edit markers. */
const previewAttributes = (marks: FormPartAttributes): FormPartAttributes => ({
	...marks,
	fields: { "data-fields": true },
	field: (field) => ({
		...fieldPartAttributes(marks.field, field),
		"data-width": field.width,
	}),
	help: (field) => ({
		...fieldPartAttributes(marks.help, field),
		"data-help": true,
	}),
	option: { "data-option": true },
});

/** Renders the form in a live preview with edit markers and preview styles, in the admin's theme when given. */
const renderPreviewPage = (
	preview: PreviewForm,
	page: { locale: string; theme: "light" | "dark" | null },
): string =>
	`<!doctype html><html lang="${escapeHtml(page.locale)}"${page.theme ? ` data-theme="${page.theme}"` : ""}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(preview.form.name)}</title><style>${previewStyles}</style></head><body>${renderForm(
		preview.form,
		{ attributes: previewAttributes(preview.attributes) },
	)}<script src="${previewScripts.page.path}"></script><script src="${routes.previewScript}"></script></body></html>`;

export default renderPreviewPage;
