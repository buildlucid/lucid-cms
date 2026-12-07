import type z from "zod";
import type { LucidHonoContext } from "../../exports/types.js";
import type { LucidConfig, ResolvedLucidConfig } from "../../types/config.js";
import type { ServiceContext } from "../../utils/services/types.js";
import type { CliLogger } from "../cli/logger.js";
import type DatabaseAdapter from "../db/adapter-base.js";
import type { DatabaseAdapterFactory } from "../db/adapter-factory.js";
import type { RenderedTemplates } from "../email/types.js";
import type { TranslationBundles } from "../i18n/types.js";
import type { LoggerOverride } from "../logger/types.js";
import type { PackageInfo } from "../package-updates/types.js";
import type { StandardSchemaV1 } from "../standard-schema/types.js";
import type { LucidAdapterOverrides } from "./create-lucid-adapters.js";
import type { LucidInvocation } from "./create-lucid-host.js";
import type RuntimeAdapterSchema from "./schema.js";

/** A runtime-specific artifact from a database adapter or plugin, such as a Cloudflare binding or Worker handler. */
export type RuntimeArtifactCustom<T = unknown> = {
	type: string;
	custom: T;
};

export type RuntimeArtifactProvider =
	| Array<RuntimeArtifactCustom>
	| ((
			env: EnvironmentVariables,
	  ) => Array<RuntimeArtifactCustom> | Promise<Array<RuntimeArtifactCustom>>);

/** The built project, which server entries import from `lucid:build`. */
export type LucidBuild = {
	/** Spread into `createLucidHost` alongside the runtime's own options. */
	host: {
		definition: LucidConfigDefinition;
		translationBundles: TranslationBundles;
		meta: Pick<
			LucidConfigDefinitionMeta,
			"emailTemplates" | "admin" | "host" | "migrationFiles"
		>;
		/** During development, sends runtime logs to Lucid's Vite plugin to print. */
		logger?: LoggerOverride;
		/** In commands' task servers, an inline queue and no agent runner, so pending jobs and agent runs finish inside the command. */
		adapterOverrides?: LucidAdapterOverrides;
	};
	/** The exports of each plugin's Vite `module`, keyed by plugin. */
	pluginModules: Record<string, unknown>;
	/** Admin HTML for admin navigations no route handles, omitted when static assets serve it. */
	admin?: { html: string };
	/** Runtime tasks supplied by the Vite plugin during development and omitted from builds. */
	dev?: LucidDevBuild;
};

/** What the Vite plugin gives server entries during development to run tasks, such as migrations, inside the runtime. */
export type LucidDevBuild = {
	/** Authenticates the plugin's task requests. */
	token: string;
	/** Project migration files, imported through the server environment so they run where the database is. */
	migrations: LucidDevModule[];
	/** Project seed files, imported the same way for the seed commands. */
	seeds: LucidDevModule[];
};

/** A project file the server environment imports on demand. */
export type LucidDevModule = {
	path: string;
	load: () => Promise<{ default?: unknown }>;
};

/**
 * Lucid running inside a framework's server, which the runtime's hosted module creates from `lucid:build` and the
 * framework reaches through `lucid:hosted`.
 */
export type HostedLucid = {
	/**
	 * Serves Lucid routes after development tasks. Pass `clientAddress` when the runtime cannot read
	 * the connection address.
	 */
	handle(
		request: Request,
		options?: { clientAddress?: string },
	): Promise<Response>;
	/** Creates an invocation the caller destroys, such as one per framework request for the toolkit. */
	createInvocation(): Promise<LucidInvocation>;
	/** Destroys the hosts this instance created. */
	destroy(): Promise<void>;
};

export type AdapterKeys = {
	queue: string;
	kv: string;
	/** Every configured storage adapter, empty when media storage is off. */
	mediaStorage: string[];
	mediaDelivery: string;
	email: string;
	database: string;
	cdn: string | null;
	captcha: string | null;
};

export type RuntimeSupport = {
	unsupported?: {
		databaseAdapter?: Array<{ key: string; message?: string }>;
		queueAdapter?: Array<{ key: string; message?: string }>;
		kvAdapter?: Array<{ key: string; message?: string }>;
		mediaStorageAdapter?: Array<{ key: string; message?: string }>;
		mediaDeliveryAdapter?: Array<{ key: string; message?: string }>;
		emailAdapter?: Array<{ key: string; message?: string }>;
	};
	notices?: {
		databaseAdapter?: Array<{ key: string; message: string }>;
		queueAdapter?: Array<{ key: string; message: string }>;
		kvAdapter?: Array<{ key: string; message: string }>;
		mediaStorageAdapter?: Array<{ key: string; message: string }>;
		mediaDeliveryAdapter?: Array<{ key: string; message: string }>;
		emailAdapter?: Array<{ key: string; message: string }>;
	};
};

/** Fetches an external URL with GET without following redirects. */
export type PublicFetch = (
	url: URL,
	init?: Pick<RequestInit, "headers" | "signal">,
) => Promise<Response>;

/** How long a shared cache may keep a response, and the tags that purge it sooner. */
export type SharedCachePolicy = {
	ttlSeconds: number;
	tags: string[];
};

/**
 * A cache in front of Lucid, from the runtime or `cdn.adapter`, that can serve responses without
 * invoking Lucid. Lucid marks the responses it may keep and purges their tags after commit.
 */
export type SharedCache = {
	/** The headers that let the cache keep a response under the policy. */
	headers: (
		context: ServiceContext,
		policy: SharedCachePolicy,
	) => Record<string, string>;
	/** Removes cached responses carrying any of the tags, wherever they are cached. Throws when the cache refuses. */
	purge: (
		context: ServiceContext,
		params: SharedCachePurgeParams,
	) => Promise<void>;
};

export type SharedCachePurgeParams = {
	tags: string[];
};

export type AdapterRuntimeContext = {
	/** The runtime key of the adapter */
	runtime: string;
	/** Runtime package metadata for update checks. */
	package?: PackageInfo;
	/** The server handling requests, `lucid` for Lucid's server or a framework key such as `astro`. */
	host: string;
	/** True when running from built/compiled bundle, false when running from source in development */
	compiled: boolean;
	/** The function to get the connection information from the Hono context */
	getConnectionInfo: (c: LucidHonoContext) => NetAddrInfo;
	/**
	 * Rejects hosts resolving to private addresses. Network-isolated platforms may use plain `fetch`.
	 * Omit to disable external fetching.
	 */
	fetchPublic?: PublicFetch;
	/** The runtime's own cache in front of Lucid, beside any CDN. Omit when there is none, and responses keep their own headers. */
	sharedCache?: SharedCache;
	/** The support information for the runtime adapter */
	support?: RuntimeSupport;
	/** Path to an emitted `lucid:build` module relative to the build output, or null, for loading the project in another thread. */
	buildModule: string | null;
	/** The exports of each plugin's Vite `module`, keyed by plugin. */
	pluginModules?: Record<string, unknown>;
};

export interface EnvironmentVariables extends Record<string, unknown> {}

/** Controls whether a live database connection belongs to a runtime or invocation. */
export type DatabaseConnectionScope = "runtime" | "invocation";

/** Host setup and teardown context. Read request-specific bindings from ServiceContext during operations. */
export type AdapterLifecycleContext = {
	config: ResolvedLucidConfig;
	/**
	 * Host environment for adapter setup. Request-isolated runtimes must read live I/O bindings from
	 * each service context.
	 */
	env?: EnvironmentVariables;
	runtimeContext?: AdapterRuntimeContext;
};

export type GetEnvVarsLogger = {
	instance: CliLogger;
	silent: boolean;
};

export type RuntimeAdapterEnvLoader = (props: {
	logger: GetEnvVarsLogger;
}) => Record<string, unknown> | Promise<Record<string, unknown>>;

export type RuntimeAdapterOptionsResolver = (
	env: EnvironmentVariables,
) => void | Promise<void>;

/** Receives parsed environment values and returns project settings synchronously. */
export type LucidConfigFactory = (env: EnvironmentVariables) => LucidConfig;
/** Mutates the resolved config draft synchronously. Returning a replacement config is unsupported. */
export type ConfigTransform = (draft: ResolvedLucidConfig) => void;

export type LucidConfigDefinitionMeta = {
	/** Development hosts render the admin through Vite. */
	admin?: "development" | "static";
	emailTemplates?: RenderedTemplates;
	/** The key of the framework serving Lucid, when it isn't Lucid's own server. */
	host?: string;
	/** The keys of the project's migration files, their file stems. Builds leave the files out, as only commands run them. */
	migrationFiles?: string[];
};

export type RuntimeAdapterValue =
	| RuntimeAdapter
	| Promise<RuntimeAdapter>
	| (() => RuntimeAdapter | Promise<RuntimeAdapter>);

export type DatabaseAdapterValue =
	| DatabaseAdapter
	| Promise<DatabaseAdapter>
	| DatabaseAdapterFactory
	| Promise<DatabaseAdapterFactory>;

/** Runtime, database and project configuration passed to defineConfig. */
export type LucidConfigDefinition = {
	/** Parses env with a Standard Schema before passing it to `config` and `db`. */
	env?: StandardSchemaV1;
	/** Runtime adapter or factory for the deployment platform. */
	runtime: RuntimeAdapterValue;
	/** Database adapter or environment-aware factory. */
	db: DatabaseAdapterValue;
	/** Return project settings using the parsed environment. */
	config: LucidConfigFactory;
	/** Applies final project changes after plugin configuration. */
	configure?: ConfigTransform;
};

export type RuntimeAdaptConfig = (
	definition: LucidConfigDefinition,
	meta?: LucidConfigDefinitionMeta,
) => LucidConfigDefinition;

/** Deployment platform adapter with optional CLI support. */
export type RuntimeAdapter = z.infer<typeof RuntimeAdapterSchema> & {
	getEnvVars?: RuntimeAdapterEnvLoader;
	resolveOptions?: RuntimeAdapterOptionsResolver;
	adaptConfig?: RuntimeAdaptConfig;
};

// ------------------------------------------------------------
// Hono

// - https://hono.dev/docs/helpers/conninfo#type-definitions

type AddressType = "IPv6" | "IPv4" | undefined;

type NetAddrInfo = {
	/**
	 * Transport protocol type
	 */
	transport?: "tcp" | "udp";
	/**
	 * Transport port number
	 */
	port?: number;

	address?: string;
	addressType?: AddressType;
} & (
	| {
			/**
			 * Host name such as IP Addr
			 */
			address: string;

			/**
			 * Host name type
			 */
			addressType: AddressType;
	  }
	// oxlint-disable-next-line typescript/no-empty-object-type
	| {}
);
