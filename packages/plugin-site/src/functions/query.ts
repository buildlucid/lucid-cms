import { type RenderInfo, withRender } from "@lucidkiln/core";
import type { SiteState } from "../types.js";

/** A query string parameter's first value. Null when it is missing, or where the output is shared between visitors. */
const query = withRender(
	(render: RenderInfo<SiteState>, name: string) =>
		(render.cached ? null : render.state.query?.get(name)) ?? null,
);

export default query;
