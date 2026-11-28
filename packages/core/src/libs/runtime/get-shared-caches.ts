import type { CdnAdapterInstance } from "../cdn/types.js";
import type { AdapterRuntimeContext, SharedCache } from "./types.js";

/** The shared caches in front of Lucid: the runtime's own, and a CDN's. */
const getSharedCaches = (props: {
	runtimeContext?: AdapterRuntimeContext;
	cdn?: CdnAdapterInstance | null;
}): SharedCache[] =>
	[props.runtimeContext?.sharedCache, props.cdn?.cache].filter(
		(cache) => cache !== undefined,
	);

export default getSharedCaches;
