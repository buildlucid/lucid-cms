import type { ResolvedLucidConfig } from "../../types/config.js";
import { createAdapterLifecycleContext } from "../runtime/adapter-lifecycle.js";
import type {
	AdapterRuntimeContext,
	EnvironmentVariables,
} from "../runtime/types.js";
import getKvAdapter from "./get-adapter.js";
import type { KvAdapterInstance } from "./types.js";

/** Resolve or use a supplied KV adapter and run its init hook. */
export const getInitializedKvAdapter = async (
	config: ResolvedLucidConfig,
	options: {
		adapter?: KvAdapterInstance;
		env?: EnvironmentVariables;
		runtimeContext?: AdapterRuntimeContext;
	} = {},
): Promise<KvAdapterInstance> => {
	const adapter = options.adapter ?? (await getKvAdapter(config));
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

/** Run a KV adapter destroy lifecycle hook when one exists. */
export const destroyKvAdapter = async (
	adapter: KvAdapterInstance | undefined,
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
