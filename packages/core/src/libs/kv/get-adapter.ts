import type { ResolvedLucidConfig } from "../../types/config.js";
import { LucidError } from "../../utils/errors/index.js";
import checkAdapterKey from "../runtime/check-adapter-key.js";
import passthroughKvAdapter from "./adapters/passthrough.js";
import type { KvAdapterInstance } from "./types.js";

/** Resolves the configured KV adapter, using passthrough storage when omitted. */
const getKvAdapter = async (
	config: Pick<ResolvedLucidConfig, "kv">,
): Promise<KvAdapterInstance> => {
	if (!config.kv?.adapter) return passthroughKvAdapter();

	try {
		const adapter = await (typeof config.kv.adapter === "function"
			? config.kv.adapter()
			: config.kv.adapter);
		checkAdapterKey("KV", adapter.key);
		return adapter;
	} catch (error) {
		if (error instanceof LucidError) throw error;
		throw new LucidError({
			message: "The configured KV adapter could not be initialized.",
			data: {
				errorMessage: error instanceof Error ? error.message : String(error),
			},
		});
	}
};

export default getKvAdapter;
