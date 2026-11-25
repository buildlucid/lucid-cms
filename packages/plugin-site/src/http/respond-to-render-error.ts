import { logger } from "@lucidcms/core";
import type { LucidHonoContext } from "@lucidcms/core/types";
import { KilnRenderError } from "@lucidkiln/core";
import { errorPages, PLUGIN_KEY } from "../constants.js";
import { SiteNotFoundError, SiteRedirectError } from "../errors.js";
import type { Site } from "../site/create-site-loader.js";
import type { SiteState } from "../types.js";
import carryQueryString from "./carry-query-string.js";
import createDevErrorPage from "./create-dev-error-page.js";
import redirectNotFound from "./redirect-not-found.js";
import renderErrorPage from "./render-error-page.js";

const respondToRenderError = async (props: {
	hono: LucidHonoContext;
	site: Site;
	state: SiteState;
	error: unknown;
	development: boolean;
	/** Sent with 404 pages, which bots crawling random URLs would otherwise render every time; 500s are never cached. */
	cacheControl: string | undefined;
}) => {
	const { hono, site, state, error } = props;
	const cause = error instanceof KilnRenderError ? error.cause : error;

	if (cause instanceof SiteRedirectError) {
		// The query string, such as a preview token or a form's status, must survive the redirect.
		return hono.redirect(
			carryQueryString(cause.location, new URL(hono.req.url).search),
			cause.status,
		);
	}
	if (cause instanceof SiteNotFoundError) {
		const redirect = await redirectNotFound({ hono, site, state });
		if (redirect) return redirect;

		return renderErrorPage({
			hono,
			site,
			state,
			template: errorPages.notFound,
			status: 404,
			cacheControl: props.cacheControl,
		});
	}

	logger.error({
		scope: PLUGIN_KEY,
		event: "plugin-site.render.failed",
		message: `Failed to render ${state.path}`,
		error,
	});
	// Keeps CDNs from holding on to a failed render.
	hono.header("cache-control", "no-store");

	const page = await renderErrorPage({
		hono,
		site,
		state,
		template: errorPages.serverError,
		status: 500,
	});
	if (page) return page;
	if (props.development)
		return hono.html(createDevErrorPage({ error, data: site.data }), 500);
	throw error;
};

export default respondToRenderError;
