import type { ResolvedLucidConfig } from "../../types/config.js";
import { createAdapterLifecycleContext } from "../runtime/adapter-lifecycle.js";
import type {
	AdapterRuntimeContext,
	EnvironmentVariables,
} from "../runtime/types.js";
import getMediaStorageAdapters from "./get-adapter.js";
import type { ResolvedMediaStorageAdapter } from "./types.js";

/** Resolve or use supplied media storage adapters and run their init hooks. */
export const getInitializedMediaStorageAdapters = async (
	config: ResolvedLucidConfig,
	options: {
		adapters?: ResolvedMediaStorageAdapter[];
		env?: EnvironmentVariables;
		runtimeContext?: AdapterRuntimeContext;
	} = {},
): Promise<ResolvedMediaStorageAdapter[]> => {
	const adapters = options.adapters ?? (await getMediaStorageAdapters(config));
	const context = createAdapterLifecycleContext({
		config,
		env: options.env,
		runtimeContext: options.runtimeContext,
	});

	const initialized: ResolvedMediaStorageAdapter[] = [];
	try {
		for (const adapter of adapters) {
			initialized.push(adapter);
			await adapter.lifecycle?.init?.(context);
		}
	} catch (error) {
		await Promise.allSettled(
			initialized.map((adapter) => adapter.lifecycle?.destroy?.(context)),
		);
		throw error;
	}

	return adapters;
};

/** Run each media storage adapter's destroy lifecycle hook. */
export const destroyMediaStorageAdapters = async (
	adapters: ResolvedMediaStorageAdapter[] | undefined,
	options: {
		config: ResolvedLucidConfig;
		env?: EnvironmentVariables;
		runtimeContext?: AdapterRuntimeContext;
	},
): Promise<void> => {
	if (!adapters?.length) return;

	const context = createAdapterLifecycleContext({
		config: options.config,
		env: options.env,
		runtimeContext: options.runtimeContext,
	});
	await Promise.all(
		adapters.map((adapter) => adapter.lifecycle?.destroy?.(context)),
	);
};
