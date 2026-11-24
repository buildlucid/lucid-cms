import { previewScripts } from "@lucidcms/client/contract";
import { routes } from "../../constants.js";
import escapeHtml from "../../shared/escape-html.js";
import renderForm from "../../shared/render-form.js";
import type { PreviewForm } from "./read-preview-form.js";

/** Preview-only styles for controls and the 12-column field grid. */
const previewStyles = `
*{box-sizing:border-box}
body{margin:0;padding:2rem;min-height:100vh;display:grid;align-content:center;font:16px/1.5 system-ui,sans-serif;color:#18181b;background:#fff}
form{width:100%;max-width:44rem;margin:0 auto}
[data-form--fields]{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:1rem}
[data-form--field]{grid-column:span 12;min-width:0;margin:0;padding:0;border:0}
[data-form--width="8"]{grid-column:span 8}
[data-form--width="6"]{grid-column:span 6}
[data-form--width="4"]{grid-column:span 4}
[data-form--width="3"]{grid-column:span 3}
[data-form--field]>label,[data-form--field]>legend{display:block;font-size:.875rem;font-weight:500;margin-bottom:.375rem;padding:0}
[data-form--field] [aria-hidden=true]{color:#dc2626}
[data-form--option]{font-weight:400}
[data-form--field] input:not([type=checkbox]):not([type=radio]),[data-form--field] select,[data-form--field] textarea{width:100%;font:inherit;padding:.5rem .75rem;border:1px solid #d4d4d8;border-radius:.5rem;background:#fff}
[data-form--help]{margin:.375rem 0 0;font-size:.8125rem;color:#71717a}
button[type=submit]{margin-top:1.25rem;font:inherit;font-weight:500;padding:.5rem 1.25rem;border:0;border-radius:.5rem;background:#18181b;color:#fff}
@media (max-width:40rem){[data-form--field]{grid-column:span 12}}
`.trim();

/** Renders the form in a live preview with edit markers and preview styles. */
const renderPreviewPage = (preview: PreviewForm, locale: string): string =>
	`<!doctype html><html lang="${escapeHtml(locale)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(preview.form.name)}</title><style>${previewStyles}</style></head><body>${renderForm(
		preview.form,
		{ attributes: preview.attributes },
	)}<script src="${previewScripts.page.path}"></script><script src="${routes.previewScript}"></script></body></html>`;

export default renderPreviewPage;
