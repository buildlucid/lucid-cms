import { previewParams, previewScripts } from "@lucidcms/client/contract";
import { copy, defineRoute, LucidError } from "@lucidcms/core";
import { PREVIEW_PATH, PREVIEW_SCRIPT_PATH } from "../constants.js";
import readPreviewSettings from "../services/preview/read-preview-settings.js";
import renderPreviewPage from "../services/preview/render-preview-page.js";

/**
 * Starts Lucid's preview script on the preview page, updating it in place as the settings change.
 * A file of its own, so the page works under a Content Security Policy that refuses inline
 * scripts.
 */
const previewScript = `window[Symbol.for(${JSON.stringify(Symbol.keyFor(previewScripts.page.key))})]?.setup({handlers:new Set(),morph:true,serverMarkup:new WeakMap()});`;

/**
 * Routes for the settings' builder preview: the page it frames and that page's script. The page
 * is read with the preview's token, which only the builder holds, so it needs no login.
 */
const previewRoutes = () => [
	defineRoute({
		method: "get",
		path: PREVIEW_PATH,
		handler: async ({ hono, context }) => {
			const locale = hono.req.query("locale");
			const preview = await readPreviewSettings(context, {
				token: hono.req.query(previewParams.token) ?? "",
				locale,
			});
			if (preview.error) throw new LucidError(preview.error);
			if (preview.data === null) {
				throw new LucidError({ type: "basic", status: 404 });
			}

			const theme = hono.req.query(previewParams.theme);
			return hono.html(
				renderPreviewPage(preview.data, {
					locale: locale ?? context.config.localization.defaultLocale ?? "en",
					theme: theme === "light" || theme === "dark" ? theme : null,
					captions: {
						banner: context.translate(
							copy("server:plugin.cookies.preview.banner"),
						),
						details: context.translate(
							copy("server:plugin.cookies.preview.details"),
						),
						trigger: context.translate(
							copy("server:plugin.cookies.preview.trigger"),
						),
						messages: context.translate(
							copy("server:plugin.cookies.preview.messages"),
						),
					},
				}),
				200,
				{
					"Cache-Control": "private, no-store",
					"Referrer-Policy": "no-referrer",
				},
			);
		},
	}),
	defineRoute({
		method: "get",
		path: PREVIEW_SCRIPT_PATH,
		handler: async ({ hono }) =>
			hono.body(previewScript, 200, {
				"Content-Type": "text/javascript; charset=utf-8",
				"Cache-Control": "public, max-age=3600",
			}),
	}),
];

export default previewRoutes;
