import { previewScripts } from "@lucidcms/client/contract";
import { routes } from "../../constants.js";
import escapeHtml from "../../shared/escape-html.js";
import type { PreviewForm } from "./read-preview-form.js";
import renderPreviewForm from "./render-preview-form.js";

/** The preview's colors in the admin's dark theme. */
const darkColors =
	"color-scheme:dark;--title:oklch(93.5% 0 0);--body:oklch(74.5% 0 0);--muted:oklch(70.576% 0 0);--page:oklch(16% 0 0);--field:oklch(19.5% 0 0);--line:oklch(100% 0 0 / 0.075);--required:oklch(66.955% 0.19822 24.203);--button:oklch(92.191% 0 0);--button-text:oklch(20.463% 0 0)";

/**
 * Preview-only styles for controls and the 12-column field grid, in the admin's own colors and
 * type scale. Dark with the admin's dark theme, or the device's when the page isn't given one.
 */
const previewStyles = `
:root{color-scheme:light;--title:oklch(16.5% 0.006 286);--body:oklch(39% 0.012 286);--muted:oklch(51% 0.012 286);--page:oklch(97.3% 0.002 286);--field:oklch(99.6% 0 0);--line:oklch(21% 0.006 286 / 0.15);--required:oklch(57.583% 0.20883 29.482);--button:oklch(20% 0.006 286);--button-text:oklch(99% 0 0)}
:root[data-theme=dark]{${darkColors}}
@media (prefers-color-scheme:dark){:root:not([data-theme]){${darkColors}}}
*{box-sizing:border-box}
body{margin:0;padding:1.5rem;min-height:100vh;display:grid;align-content:center;font:.875rem/1.5 Inter,ui-sans-serif,system-ui,sans-serif;letter-spacing:-.006em;color:var(--body);background:var(--page)}
form{width:100%;max-width:36rem;margin:0 auto}
[data-fields]{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:.875rem}
[data-field]{grid-column:span 12;min-width:0;margin:0;padding:0;border:0}
[data-width="8"]{grid-column:span 8}
[data-width="6"]{grid-column:span 6}
[data-width="4"]{grid-column:span 4}
[data-width="3"]{grid-column:span 3}
[data-field]>label,[data-field]>legend{display:block;font-size:.8125rem;font-weight:500;color:var(--title);margin-bottom:.375rem;padding:0}
[data-field] [aria-hidden=true]{color:var(--required)}
[data-field]>[data-option]{font-weight:400;color:inherit}
[data-field] input:not([type=checkbox]):not([type=radio]),[data-field] select,[data-field] textarea{width:100%;font:inherit;color:var(--title);padding:.375rem .625rem;border:1px solid var(--line);border-radius:.375rem;background:var(--field)}
[data-field] input[type=checkbox],[data-field] input[type=radio]{accent-color:var(--button)}
[data-description]{margin:.375rem 0 0;font-size:.75rem;color:var(--muted)}
button[type=submit]{margin-top:1rem;font:inherit;font-size:.8125rem;font-weight:500;line-height:1.25rem;padding:.3125rem .75rem;border:1px solid var(--button);border-radius:.375rem;background:var(--button);color:var(--button-text)}
@media (max-width:40rem){[data-field]{grid-column:span 12}}
`.trim();

/** Renders the form in a live preview with edit markers and preview styles, in the admin's theme when given. */
const renderPreviewPage = (
	preview: PreviewForm,
	page: { locale: string; theme: "light" | "dark" | null },
): string =>
	`<!doctype html><html lang="${escapeHtml(page.locale)}"${page.theme ? ` data-theme="${page.theme}"` : ""}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(preview.form.label)}</title><style>${previewStyles}</style></head><body>${renderPreviewForm(preview)}<script src="${previewScripts.page.path}"></script><script src="${routes.previewScript}"></script></body></html>`;

export default renderPreviewPage;
