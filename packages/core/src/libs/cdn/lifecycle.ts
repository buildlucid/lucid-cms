import type { ResolvedLucidConfig } from "../../types/config.js";
import { LucidError } from "../../utils/errors/index.js";
import { createAdapterLifecycleContext } from "../runtime/adapter-lifecycle.js";
import type {
	AdapterRuntimeContext,
	EnvironmentVariables,
} from "../runtime/types.js";
import getCdnAdapter from "./get-adapter.js";
import type { CdnAdapterInstance } from "./types.js";

/** Resolve or use a supplied CDN adapter and run its init hook. */
export const getInitializedCdnAdapter = async (
	config: ResolvedLucidConfig,
	options: {
		adapter?: CdnAdapterInstance | null;
		env?: EnvironmentVariables;
		runtimeContext?: AdapterRuntimeContext;
	} = {},
): Promise<CdnAdapterInstance | null> => {
	const adapter = Object.hasOwn(options, "adapter")
		? (options.adapter ?? null)
		: await getCdnAdapter(config);
	if (!adapter) return null;
	//* media URLs and the Content Security Policy are built from it, so it must be a bare origin
	if (
		!URL.canParse(adapter.url) ||
		new URL(adapter.url).origin !== adapter.url
	) {
		throw new LucidError({
			message: `The CDN adapter's url, ${adapter.url}, must be an origin such as https://media.example.com, without a path or trailing slash.`,
		});
	}

	const context = createAdapterLifecycleContext({
		config,
		env: options.env,
		runtimeContext: options.runtimeContext,
	});

	try {
		await adapter.lifecycle?.init?.(context);
	} catch (error) {
		await Promise.allSettled([adapter.lifecycle?.destroy?.(context)]);
		throw error;
	}

	return adapter;
};

/** Run a CDN adapter destroy hook when one exists. */
export const destroyCdnAdapter = async (
	adapter: CdnAdapterInstance | null | undefined,
	options: {
		config: ResolvedLucidConfig;
		env?: EnvironmentVariables;
		runtimeContext?: AdapterRuntimeContext;
	},
): Promise<void> => {
	if (!adapter) return;

	await adapter.lifecycle?.destroy?.(
		createAdapterLifecycleContext({
			config: options.config,
			env: options.env,
			runtimeContext: options.runtimeContext,
		}),
	);
};
