import type { ResolvedLucidConfig } from "../../types/config.js";
import { LucidError } from "../../utils/errors/index.js";
import checkAdapterKey from "../runtime/check-adapter-key.js";
import type { CdnAdapterInstance } from "./types.js";

/** Resolves the configured CDN adapter, returning null when omitted. */
const getCdnAdapter = async (
	config: Pick<ResolvedLucidConfig, "cdn">,
): Promise<CdnAdapterInstance | null> => {
	if (!config.cdn?.adapter) return null;

	try {
		const adapter = await (typeof config.cdn.adapter === "function"
			? config.cdn.adapter()
			: config.cdn.adapter);
		checkAdapterKey("CDN", adapter.key);
		return adapter;
	} catch (error) {
		if (error instanceof LucidError) throw error;
		throw new LucidError({
			message: "The configured CDN adapter could not be initialized.",
			data: {
				errorMessage: error instanceof Error ? error.message : String(error),
			},
		});
	}
};

export default getCdnAdapter;
