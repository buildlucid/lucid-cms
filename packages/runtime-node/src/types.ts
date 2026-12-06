import type {
	EnvironmentVariables,
	RuntimeAdapter,
} from "@lucidcms/core/types";

/** Node server settings accepted by node(). */
export type NodeRuntimeOptions = {
	/** HTTP listener settings. */
	server?: {
		/** TCP port on which to listen. */
		port?: number;
		/** Network interface or hostname to bind. */
		hostname?: string;
	};
};

/** Resolve server options from parsed environment variables. */
export type NodeRuntimeOptionsFactory = (
	env: EnvironmentVariables,
) => NodeRuntimeOptions | Promise<NodeRuntimeOptions>;

export type NodeRuntimeOptionsValue =
	| NodeRuntimeOptions
	| NodeRuntimeOptionsFactory;

export type NodeRuntimeAdapter = RuntimeAdapter & {
	getOptions: () => NodeRuntimeOptions | undefined;
	resolveOptions: (env: EnvironmentVariables) => Promise<void>;
};
