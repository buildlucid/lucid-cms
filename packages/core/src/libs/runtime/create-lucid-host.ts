import type { ResolvedLucidConfig } from "../../types/config.js";
import { LucidError } from "../../utils/errors/index.js";
import createServiceContext from "../../utils/services/create-service-context.js";
import type {
	CreateServiceContextOptions,
	ServiceContext,
} from "../../utils/services/types.js";
import { resolveConfigDefinition } from "../config/resolve-config-definition.js";
import type LucidDatabase from "../db/client/lucid-database.js";
import type TableRegistry from "../db/client/table/registry.js";
import createLucidDatabase from "../db/create-lucid-database.js";
import createLucidTableRegistry from "../db/create-lucid-table-registry.js";
import type { DatabaseConnection } from "../db/types.js";
import createApp from "../http/app.js";
import type { HttpExtension } from "../http/types.js";
import prepareTranslations from "../i18n/prepare-translations.js";
import { setProjectTranslations } from "../i18n/translate.js";
import type { TranslationBundles, TranslationStore } from "../i18n/types.js";
import logger from "../logger/index.js";
import type { LoggerOverride } from "../logger/types.js";
import type { StandardSchemaV1 } from "../standard-schema/types.js";
import createToolkit from "../toolkit/create-toolkit.js";
import type { Toolkit } from "../toolkit/types.js";
import createLucidAdapters, {
	type LucidAdapterDefaults,
	type LucidAdapterInstances,
	type LucidAdapterOverrides,
} from "./create-lucid-adapters.js";
import parseEnv from "./parse-env.js";
import parseExecutionContext from "./parse-execution-context.js";
import type {
	AdapterKeys,
	AdapterRuntimeContext,
	DatabaseConnectionScope,
	EnvironmentVariables,
	LucidConfigDefinition,
	LucidConfigDefinitionMeta,
} from "./types.js";

type CreateLucidHostSharedOptions = {
	runtimeContext: AdapterRuntimeContext;
	/** Adapter instances to use instead of their configured equivalents. */
	adapterOverrides?: LucidAdapterOverrides;
	/** Adapter instances the runtime supplies, such as its agent runner, which `adapterOverrides` still replace. */
	adapterDefaults?: LucidAdapterDefaults;
	http?: {
		extensions?: HttpExtension[];
	};
	/** Determines who owns live database connections created by this host. */
	databaseScope: DatabaseConnectionScope;
	/** Replaces the config's logger when this host resolves its config. */
	logger?: LoggerOverride;
};

/** Options used to create a Lucid instance within another framework or host. */
export type CreateLucidHostOptions = CreateLucidHostSharedOptions &
	(
		| {
				definition: LucidConfigDefinition;
				envSchema?: StandardSchemaV1;
				env?: Record<string, unknown>;
				translationBundles?: TranslationBundles;
				meta?: LucidConfigDefinitionMeta;
		  }
		| {
				config: ResolvedLucidConfig;
				translationStore: TranslationStore;
				env?: EnvironmentVariables;
		  }
	);

/** One request, scheduled event or other runtime invocation of a Lucid host. */
export type LucidInvocation = {
	/** Returns the fully initialized service context for this invocation. */
	getServiceContext(
		request?: CreateServiceContextOptions["request"],
	): Promise<ServiceContext>;
	/** Returns a public toolkit backed by this invocation. */
	getToolkit(
		request?: CreateServiceContextOptions["request"],
	): Promise<Toolkit>;
	/** Handles an HTTP request using this invocation's database connection. */
	handle(options: {
		request: Request;
		executionContext?: unknown;
		requestBindings?: object;
	}): Promise<Response>;
	/** Waits for registered background work before releasing invocation resources. */
	destroy(): Promise<void>;
};

/** An initialized Lucid application host owned by an external runtime. */
export type LucidHost = {
	config: ResolvedLucidConfig;
	env?: EnvironmentVariables;
	runtimeContext: AdapterRuntimeContext;
	adapterKeys: AdapterKeys;
	/** The host's initialized adapters, which it destroys with itself. */
	adapters: LucidAdapterInstances;
	translationStore: TranslationStore;
	issues: Awaited<ReturnType<typeof createApp>>["issues"];
	createInvocation(options?: {
		env?: Record<string, unknown>;
	}): LucidInvocation;
	destroy(): Promise<void>;
};

/** Creates a fully initialized application host with explicit invocation lifecycles. */
const createLucidHost = async (
	options: CreateLucidHostOptions,
): Promise<LucidHost> => {
	const resolved =
		"config" in options
			? {
					config: options.config,
					env: options.env,
					rawEnv: options.env,
				}
			: await resolveConfigDefinition({
					definition: options.definition,
					envSchema: options.envSchema,
					env: options.env,
					meta: options.meta,
					processConfigOptions: {
						skipValidation: true,
						logger: options.logger,
					},
				});

	//* a server only reports on external migrations, so it needs their keys and not their code
	resolved.config.db.registerKnownExternalMigrations([
		...resolved.config.migrations.map((migration) => migration.key),
		...("meta" in options ? (options.meta?.migrationFiles ?? []) : []),
	]);

	const invocationEnvs = new WeakMap<
		Record<string, unknown>,
		EnvironmentVariables
	>();

	if (resolved.env) {
		invocationEnvs.set(resolved.env, resolved.env);
		if (resolved.rawEnv) invocationEnvs.set(resolved.rawEnv, resolved.env);
	}

	const resolveInvocationEnv = (
		rawEnv: Record<string, unknown> | undefined,
	) => {
		if (!rawEnv) return resolved.env;

		const cached = invocationEnvs.get(rawEnv);
		if (cached) return cached;

		const env =
			parseEnv(
				rawEnv,
				"definition" in options
					? (options.envSchema ?? options.definition.env)
					: undefined,
			) ?? rawEnv;
		invocationEnvs.set(rawEnv, env);
		invocationEnvs.set(env, env);
		return env;
	};

	const translationStore =
		"translationStore" in options
			? options.translationStore
			: (
					await prepareTranslations({
						config: resolved.config,
						bundles: options.translationBundles,
					})
				).translationStore;
	setProjectTranslations(translationStore);

	const adapters = await createLucidAdapters({
		config: resolved.config,
		env: resolved.env,
		runtimeContext: options.runtimeContext,
		overrides: options.adapterOverrides,
		defaults: options.adapterDefaults,
	});
	let app: Awaited<ReturnType<typeof createApp>>;

	try {
		app = await createApp({
			config: resolved.config,
			translationStore,
			env: resolved.env,
			runtimeContext: options.runtimeContext,
			adapters: adapters.instances,
			http: options.http,
		});
	} catch (error) {
		await adapters.destroy();
		throw error;
	}

	let runtimeDatabasePromise: Promise<DatabaseConnection> | undefined;
	let runtimeLucidDatabasePromise: Promise<LucidDatabase> | undefined;
	let tableRegistry: TableRegistry | undefined;
	let destroyed = false;
	let destroyPromise: Promise<void> | undefined;
	const activeInvocations = new Set<LucidInvocation>();

	const createDatabase = (env?: EnvironmentVariables) =>
		resolved.config.db.connect(env ?? {});

	//* Share table metadata across per-request connections.
	const bindLucidDatabase = (database: DatabaseConnection) => {
		tableRegistry ??= createLucidTableRegistry({
			adapter: resolved.config.db,
			collections: resolved.config.collections,
			tables: resolved.config.tables,
		});

		return createLucidDatabase({
			client: database.client,
			adapter: resolved.config.db,
			registry: tableRegistry,
		});
	};

	const getRuntimeDatabase = () => {
		if (!runtimeDatabasePromise) {
			runtimeDatabasePromise = Promise.resolve(
				createDatabase(resolved.env),
			).catch((error) => {
				runtimeDatabasePromise = undefined;
				throw error;
			});
		}

		return runtimeDatabasePromise;
	};

	const getRuntimeLucidDatabase = () => {
		if (!runtimeLucidDatabasePromise) {
			runtimeLucidDatabasePromise = getRuntimeDatabase()
				.then(bindLucidDatabase)
				.catch((error) => {
					runtimeLucidDatabasePromise = undefined;
					throw error;
				});
		}

		return runtimeLucidDatabasePromise;
	};

	return {
		config: resolved.config,
		env: resolved.env,
		runtimeContext: options.runtimeContext,
		adapterKeys: {
			queue: adapters.instances.queue.key,
			kv: adapters.instances.kv.key,
			mediaStorage: adapters.instances.mediaStorage.map(
				(adapter) => adapter.key,
			),
			mediaDelivery: adapters.instances.mediaDelivery.key,
			email: adapters.instances.email.key,
			database: resolved.config.db.adapter,
			cdn: adapters.instances.cdn?.key ?? null,
			captcha: adapters.instances.captcha?.key ?? null,
		},
		adapters: adapters.instances,
		translationStore,
		issues: app.issues,
		createInvocation: (invocationOptions?: {
			env?: Record<string, unknown>;
		}): LucidInvocation => {
			if (destroyed) {
				throw new LucidError({
					message: "Cannot use a Lucid host after it has been destroyed.",
				});
			}

			const env = resolveInvocationEnv(invocationOptions?.env);
			let invocationDatabasePromise: Promise<DatabaseConnection> | undefined;
			let invocationLucidDatabasePromise: Promise<LucidDatabase> | undefined;
			let invocationDestroyed = false;
			let invocationDestroyPromise: Promise<void> | undefined;
			const backgroundTasks = new Set<Promise<void>>();

			const getDatabase = () => {
				//* host destruction waits for this invocation's background work, so only its own state is checked
				if (invocationDestroyed) {
					throw new LucidError({
						message: destroyed
							? "Cannot use a Lucid host after it has been destroyed."
							: "Cannot use a Lucid invocation after it has been destroyed.",
					});
				}

				if (options.databaseScope === "runtime") {
					return getRuntimeDatabase();
				}

				if (!invocationDatabasePromise) {
					invocationDatabasePromise = Promise.resolve(
						createDatabase(env),
					).catch((error) => {
						invocationDatabasePromise = undefined;
						throw error;
					});
				}

				return invocationDatabasePromise;
			};

			const getLucidDatabase = () => {
				if (options.databaseScope === "runtime") {
					return getRuntimeLucidDatabase();
				}

				if (!invocationLucidDatabasePromise) {
					invocationLucidDatabasePromise = getDatabase()
						.then(bindLucidDatabase)
						.catch((error) => {
							invocationLucidDatabasePromise = undefined;
							throw error;
						});
				}

				return invocationLucidDatabasePromise;
			};

			const getServiceContext = async (
				request?: CreateServiceContextOptions["request"],
			): Promise<ServiceContext> => {
				const [database, db] = await Promise.all([
					getDatabase(),
					getLucidDatabase(),
				]);

				return createServiceContext({
					config: resolved.config,
					database,
					db,
					translationStore,
					env,
					runtimeContext: options.runtimeContext,
					queue: adapters.instances.queue,
					kv: adapters.instances.kv,
					mediaStorage: adapters.instances.mediaStorage,
					mediaDelivery: adapters.instances.mediaDelivery,
					email: adapters.instances.email,
					captcha: adapters.instances.captcha,
					cdn: adapters.instances.cdn,
					agentRunner: adapters.instances.agentRunner,
					request,
				});
			};

			/** Tracks work that outlives a response, so destroy waits for it before releasing resources. */
			const waitUntil = (
				promise: Promise<unknown>,
				platformContext: ReturnType<typeof parseExecutionContext>,
			) => {
				if (invocationDestroyed) {
					throw new LucidError({
						message:
							"Cannot register background work after a Lucid invocation has been destroyed.",
					});
				}

				const task = promise
					.then(() => undefined)
					.catch((error) => {
						logger.error({
							message: "Lucid invocation background work failed",
							event: "runtime.background-task.failed",
							error,
						});
					})
					.finally(() => backgroundTasks.delete(task));

				backgroundTasks.add(task);
				platformContext?.waitUntil(task);
			};

			const invocation: LucidInvocation = {
				getServiceContext,
				getToolkit: async (request) =>
					createToolkit(await getServiceContext(request)),
				handle: async (handleOptions): Promise<Response> => {
					if (invocationDestroyPromise) {
						throw new LucidError({
							message:
								"Cannot handle a request after a Lucid invocation has started closing.",
						});
					}

					const db = await getLucidDatabase();
					const platformContext = parseExecutionContext(
						handleOptions.executionContext,
					);

					return app.handle({
						request: handleOptions.request,
						db,
						env,
						executionContext: {
							...platformContext,
							waitUntil: (promise) => waitUntil(promise, platformContext),
						},
						requestBindings: handleOptions.requestBindings,
					});
				},
				destroy: async () => {
					invocationDestroyPromise ??= (async () => {
						try {
							while (backgroundTasks.size > 0) {
								await Promise.all(backgroundTasks);
							}

							invocationDestroyed = true;

							if (
								options.databaseScope === "invocation" &&
								invocationDatabasePromise
							) {
								const result = await Promise.allSettled([
									invocationDatabasePromise,
								]);
								const connection = result[0];
								if (connection?.status === "fulfilled") {
									await Promise.allSettled([connection.value.destroy()]);
								}
							}
						} finally {
							activeInvocations.delete(invocation);
						}
					})();

					return invocationDestroyPromise;
				},
			};

			activeInvocations.add(invocation);
			return invocation;
		},
		destroy: async () => {
			destroyPromise ??= (async () => {
				destroyed = true;

				await Promise.allSettled(
					Array.from(activeInvocations, (invocation) => invocation.destroy()),
				);

				const [databaseResult] = await Promise.allSettled([
					runtimeDatabasePromise,
				]);
				const database =
					databaseResult.status === "fulfilled"
						? databaseResult.value
						: undefined;

				await Promise.allSettled([
					app.destroy(),
					adapters.destroy(),
					database?.destroy(),
				]);
			})();

			return destroyPromise;
		},
	} satisfies LucidHost;
};

export default createLucidHost;
