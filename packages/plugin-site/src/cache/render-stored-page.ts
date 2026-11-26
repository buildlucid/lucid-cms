import type { ServiceContext } from "@lucidcms/core/types";
import { deferIslands } from "@lucidkiln/core";
import { HTML_CONTENT_TYPE, ISLANDS_URL, storeKeys } from "../constants.js";
import type { Site } from "../site/create-site-loader.js";
import renderOptions from "../site/render-options.js";
import type { SitePage, SiteState } from "../types.js";
import type { StoredPage } from "./read-stored-page.js";
import saveStoredPage from "./save-stored-page.js";
import trackContentReads from "./track-content-reads.js";

const renderStoredPage = async (props: {
	context: ServiceContext;
	site: Site;
	page: SitePage;
	params: Record<string, string>;
	state: SiteState;
	/** Stops the render, which isn't tied to any one request as they all wait on it. */
	signal: AbortSignal;
}): Promise<StoredPage> => {
	const tracked = await trackContentReads(props.state.toolkit, props.context);
	// Islands render for each visitor, so they get the page's query string that the stored page can't use.
	const islands = deferIslands({ url: ISLANDS_URL, query: true });

	const rendered = await props.site.freshKiln.render(
		props.page.template,
		{ route: { path: props.state.path, params: props.params } },
		{
			...renderOptions({ ...props.state, toolkit: tracked.toolkit }),
			islands,
			signal: props.signal,
		},
	);
	const stored: StoredPage = {
		body:
			props.page.contentType === HTML_CONTENT_TYPE
				? props.site.finishPage(rendered)
				: rendered,
		contentType: props.page.contentType,
		tokens: await tracked.tokens(),
	};
	// A render that ran out of time was already retried, and mustn't replace the retry's page.
	if (props.signal.aborted) return stored;

	await saveStoredPage({
		context: props.context,
		key: storeKeys.page(
			props.site.cacheNamespace,
			props.state.locale,
			props.state.path,
		),
		page: stored,
		islands: islands.manifest,
		revalidate: props.page.revalidate,
	});
	return stored;
};

export default renderStoredPage;
