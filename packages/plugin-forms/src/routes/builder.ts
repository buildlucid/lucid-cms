import { previewParams, previewScripts } from "@lucidcms/client/contract";
import {
	copy,
	defineRoute,
	formatAPIResponse,
	LucidError,
	middleware,
	openAPI,
} from "@lucidcms/core";
import { FORMS_READ_PERMISSION, routes } from "../constants.js";
import { controllerSchemas } from "../schema/forms.js";
import readPreviewForm from "../services/forms/read-preview-form.js";
import renderPreviewPage from "../services/forms/render-preview-page.js";
import type { FormsPluginOptionsInternal } from "../services/parse-plugin-options.js";

/**
 * Starts Lucid's preview script on the preview page, updating the form in place as it changes,
 * and keeps the form from being sent. A file of its own, so the page works under a Content
 * Security Policy that refuses inline scripts.
 */
const previewScript = `
window[Symbol.for(${JSON.stringify(Symbol.keyFor(previewScripts.page.key))})]?.setup({handlers:new Set(),morph:true,serverMarkup:new WeakMap()});
addEventListener("submit",function(event){event.preventDefault()});
`.trim();

const notFound = () =>
	new LucidError({
		type: "basic",
		status: 404,
		code: "not_found",
		name: copy("server:plugin.forms.not.found.name"),
		message: copy("server:plugin.forms.not.found"),
	});

/**
 * Serves the builder preview, its script and plugin email recipients. The preview page uses the
 * builder token for access.
 */
const builderRoutes = (options: FormsPluginOptionsInternal) => [
	defineRoute({
		method: "get",
		path: routes.preview,
		schema: controllerSchemas.preview,
		openAPI: {
			description:
				"Returns the page the form builder's preview frames, showing the form as it's edited. It's read with the builder's preview token rather than a login.",
			tags: ["forms-plugin"],
			summary: "Get Form Preview",
			responses: {
				200: {
					description: "The preview page.",
					content: { "text/html": { schema: { type: "string" } } },
				},
				default: openAPI.errorResponse(),
			},
		},
		handler: async ({ hono, context, input }) => {
			const preview = await readPreviewForm(context, {
				options,
				token: input.query[previewParams.token],
				locale: input.query.locale,
			});
			if (preview.error) throw new LucidError(preview.error);
			if (preview.data === null) throw notFound();

			return hono.html(
				renderPreviewPage(preview.data, {
					locale:
						input.query.locale ??
						context.config.localization.defaultLocale ??
						"en",
					theme: input.query[previewParams.theme] ?? null,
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
		path: routes.previewScript,
		handler: async ({ hono }) =>
			hono.body(previewScript, 200, {
				"Content-Type": "text/javascript; charset=utf-8",
				"Cache-Control": "public, max-age=3600",
			}),
	}),
	defineRoute({
		method: "get",
		path: routes.emails,
		schema: controllerSchemas.pluginEmails,
		middleware: [
			middleware.authenticate(),
			middleware.permissions([FORMS_READ_PERMISSION]),
		],
		openAPI: {
			description:
				"Returns who the plugin's own emails go to, which are sent for every form.",
			tags: ["forms-plugin"],
			summary: "Get Plugin Email Recipients",
			responses: openAPI.responses({
				dataSchema: controllerSchemas.pluginEmails.response,
			}),
		},
		//* read here rather than sent with the admin's scripts, which are served before anyone signs in
		handler: async ({ hono }) =>
			hono.json(
				formatAPIResponse(hono, {
					data: { recipients: options.emails.map((email) => email.to) },
				}),
			),
	}),
];

export default builderRoutes;
