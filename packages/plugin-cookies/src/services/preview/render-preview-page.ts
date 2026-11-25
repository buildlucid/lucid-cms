import { previewScripts } from "@lucidcms/client/contract";
import { PREVIEW_SCRIPT_PATH } from "../../constants.js";
import escapeHtml from "../../shared/escape-html.js";
import writeAttributes from "../../shared/write-attributes.js";
import type { PreviewSettings } from "./read-preview-settings.js";
import renderPreviewController from "./render-preview-controller.js";

/** The preview's colours in the admin's dark theme. */
const darkColours =
	"color-scheme:dark;--title:oklch(93.5% 0 0);--body:oklch(74.5% 0 0);--muted:oklch(70.576% 0 0);--page:oklch(16% 0 0);--card:oklch(19.5% 0 0);--line:oklch(100% 0 0 / 0.075);--button:oklch(92.191% 0 0);--button-text:oklch(20.463% 0 0)";

/**
 * Styles preview cards with admin colours and typography. Falls back to the device theme when no
 * admin theme is supplied.
 */
const previewStyles = `
:root{color-scheme:light;--title:oklch(16.5% 0.006 286);--body:oklch(39% 0.012 286);--muted:oklch(51% 0.012 286);--page:oklch(97.3% 0.002 286);--card:oklch(99.6% 0 0);--line:oklch(21% 0.006 286 / 0.15);--button:oklch(20% 0.006 286);--button-text:oklch(99% 0 0)}
:root[data-theme=dark]{${darkColours}}
@media (prefers-color-scheme:dark){:root:not([data-theme]){${darkColours}}}
*{box-sizing:border-box}
body{margin:0;padding:1.5rem;min-height:100vh;font:.875rem/1.5 Inter,ui-sans-serif,system-ui,sans-serif;letter-spacing:-.006em;color:var(--body);background:var(--page)}
main{display:grid;gap:2.5rem;max-width:32rem;margin:0 auto;padding-top:1.375rem}
[data-caption]{position:relative}
[data-caption]::before{content:attr(data-caption);position:absolute;bottom:100%;left:0;margin-bottom:.375rem;font-size:.75rem;font-weight:500;line-height:1rem;letter-spacing:0;color:var(--muted);white-space:nowrap}
[data-banner],[data-details],[data-messages]{display:block;width:auto;max-width:none;margin:0;padding:1rem;overflow:visible;border:1px solid var(--line);border-radius:.5rem;background:var(--card);color:inherit}
h2{margin:0 0 .25rem;font-size:.875rem;font-weight:600;color:var(--title)}
p{margin:0 0 .75rem;font-size:.8125rem}
ul{list-style:none;margin:0;padding:0}
a{display:inline-block;margin-top:.75rem;font-size:.8125rem;color:inherit}
button{font:inherit;font-size:.8125rem;font-weight:500;line-height:1.25rem;padding:.3125rem .75rem;border:1px solid var(--line);border-radius:.375rem;background:transparent;color:var(--title)}
[data-action=accept],[data-action=save]{border-color:var(--button);background:var(--button);color:var(--button-text)}
[data-actions]{display:flex;flex-wrap:wrap;gap:.5rem}
[data-categories]{margin:.75rem 0 1rem;border-top:1px solid var(--line)}
[data-category]{padding:.75rem 0;border-bottom:1px solid var(--line)}
[data-category]>label,[data-category]>span:first-child{font-weight:500;color:var(--title)}
[data-category]>input{margin:0 .375rem 0 0;vertical-align:-1px;accent-color:var(--button)}
[data-essential]{margin-left:.375rem;font-size:.75rem;color:var(--muted)}
[data-category] p{margin:.125rem 0 0;color:var(--muted)}
[data-cookies]{display:grid;gap:.375rem;margin-top:.625rem}
[data-cookies] li{padding:.5rem .625rem;border-radius:.375rem;background:var(--page)}
[data-cookies] strong{font-size:.75rem;font-weight:500;color:var(--title)}
[data-cookies] p{margin:0;font-size:.75rem}
[data-trigger]{justify-self:start}
[data-messages]{padding:0}
[data-messages] li{padding:.625rem 1rem;font-size:.8125rem}
[data-messages] li+li{border-top:1px solid var(--line)}
`.trim();

/** What each part of the preview is called, above it. */
export type PreviewCaptions = {
	banner: string;
	details: string;
	trigger: string;
	messages: string;
};

/**
 * Renders the banner, the preferences and the confirmation messages in a live preview, all shown
 * at once under their captions, with edit markers and preview styles, in the admin's theme when
 * given.
 */
const renderPreviewPage = (
	preview: PreviewSettings,
	page: {
		locale: string;
		theme: "light" | "dark" | null;
		captions: PreviewCaptions;
	},
): string => {
	const controller = renderPreviewController(preview, page.captions);
	const messages = preview.messages
		.map(
			(message) =>
				`<li${writeAttributes(message.attributes)}>${escapeHtml(message.text)}</li>`,
		)
		.join("");

	return `<!doctype html><html lang="${escapeHtml(page.locale)}"${page.theme ? ` data-theme="${page.theme}"` : ""}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(preview.settings.policy.bannerTitle)}</title><style>${previewStyles}</style></head><body><main>${controller}<ul data-messages data-caption="${escapeHtml(page.captions.messages)}">${messages}</ul></main><script src="${previewScripts.page.path}"></script><script src="${PREVIEW_SCRIPT_PATH}"></script></body></html>`;
};

export default renderPreviewPage;
