import type {
	LucidHonoContext,
	ServiceContext,
	Toolkit,
} from "@lucidcms/core/types";
import type { IslandEntry } from "@lucidkiln/core";
import { storeKeys } from "../constants.js";
import type { Site } from "../site/create-site-loader.js";
import renderOptions from "../site/render-options.js";
import type { SiteState } from "../types.js";
import readPageQuery from "./read-page-query.js";

const renderIsland = async (props: {
	hono: LucidHonoContext;
	context: ServiceContext;
	toolkit: Toolkit;
	site: Site;
	id: string;
}) => {
	const { hono, context } = props;
	const entry = await context.kv.get<IslandEntry>(context, {
		key: storeKeys.island(props.id),
		hash: true,
	});
	if (!entry) return hono.text("Not found", 404);

	const url = new URL(hono.req.url);
	const state: SiteState = {
		toolkit: props.toolkit,
		context,
		path: url.pathname,
		// The page that deferred the island read this locale; one the site no longer has falls back.
		locale: props.site.config.locales.has(entry.locale)
			? entry.locale
			: props.site.config.defaultLocale,
		preview: null,
		version: props.site.config.getVersion,
		// The `<kiln-island>` element sends its page's query string after the island's id.
		query: readPageQuery(url.search),
	};
	const html = await props.site.kiln.render(entry.template, entry.props, {
		...renderOptions(state),
		timeZone: entry.timeZone,
	});
	return hono.html(html, 200, {
		"cache-control": "no-store",
		"x-robots-tag": "noindex",
	});
};

export default renderIsland;
