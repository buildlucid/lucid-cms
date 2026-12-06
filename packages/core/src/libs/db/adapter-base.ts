import { type ColumnDataType, type ColumnDefinitionBuilder, sql } from "kysely";
import type { jsonArrayFrom } from "kysely/helpers/sqlite";
import {
	type Migration,
	type MigrationResultSet,
	Migrator,
} from "kysely/migration";
import constants from "../../constants/constants.js";
import { LucidError } from "../../utils/errors/index.js";
import type { ServiceContext } from "../../utils/services/types.js";
import { translate } from "../i18n/index.js";
import logger from "../logger/index.js";
import type { PackageInfo } from "../package-updates/types.js";
import type { EnvironmentVariables } from "../runtime/types.js";
import createToolkit from "../toolkit/create-toolkit.js";
// Migrations
import Migration00000001 from "./migrations/00000001-locales.js";
import Migration00000002 from "./migrations/00000002-options.js";
import Migration00000003 from "./migrations/00000003-users-and-permissions.js";
import Migration00000004 from "./migrations/00000004-jobs.js";
import Migration00000005 from "./migrations/00000005-emails.js";
import Migration00000006 from "./migrations/00000006-media.js";
import Migration00000007 from "./migrations/00000007-collections.js";
import Migration00000008 from "./migrations/00000008-integrations.js";
import Migration00000009 from "./migrations/00000009-share-links.js";
import Migration00000010 from "./migrations/00000010-notifications.js";
import Migration00000011 from "./migrations/00000011-lucid-remote-connections.js";
import Migration00000012 from "./migrations/00000012-ai-generations.js";
import Migration00000013 from "./migrations/00000013-preview-sessions.js";
import Migration00000014 from "./migrations/00000014-agent.js";
import type {
	DatabaseConfig,
	DatabaseConnection,
	DatabaseLimits,
	DatabaseMigrationStatus,
	ExternalMigration,
	InferredTable,
	KyselyDb,
} from "./types.js";
import getQueryBatchSize, {
	type QueryBatchOptions,
} from "./utils/get-query-batch-size.js";

export default abstract class DatabaseAdapter {
	adapter: string;
	/** Published package metadata for update checks. */
	readonly package?: PackageInfo;
	private externalMigrations: Record<string, ExternalMigration> = {};
	private knownExternalMigrations: string[] = [];
	constructor(adapter: string) {
		this.adapter = adapter;
	}
	/** Lists core migrations that cannot be rolled back because no supported schema predates them. */
	readonly protectedMigrations = [
		"00000001-locales",
		"00000002-options",
		"00000003-users-and-permissions",
		"00000004-jobs",
		"00000005-emails",
		"00000006-media",
		"00000007-collections",
		"00000008-integrations",
		"00000009-share-link",
		"00000010-notifications",
		"00000011-lucid-remote-connections",
		"00000012-ai-generations",
		"00000013-preview-sessions",
		"00000014-agent",
	];
	/**
	 * Creates an initialized live connection for the supplied runtime environment.
	 */
	abstract connect(
		env?: EnvironmentVariables,
	): DatabaseConnection | Promise<DatabaseConnection>;
	/** Returns absolute local database paths, such as SQLite files, so development serving blocks them and `-wal`/`-shm` sidecars, or none for remote databases. */
	async localFiles(_env?: EnvironmentVariables): Promise<string[]> {
		return [];
	}
	/**
	 * Return your Kysely DB's adapters jsonArrayFrom helper that aggregates a subquery into a JSON array
	 */
	abstract get jsonArrayFrom(): typeof jsonArrayFrom;
	/**
	 * Configure the features your DB supports, default values and fallback data types
	 */
	abstract get config(): DatabaseConfig;
	/**
	 * Infers the database schema using the supplied connection or transaction.
	 */
	abstract inferSchema(db: KyselyDb): Promise<InferredTable[]>;
	abstract dropAllTables(connection: DatabaseConnection): Promise<void>;
	/**
	 * Handles formatting of certain values based on the columns data type. This is used specifically for default values
	 */
	abstract formatDefaultValue(type: ColumnDataType, value: unknown): unknown;
	/**
	 * Handles formatting of certain values based on the columns data type
	 * - booleans are returned as either a boolean or 1/0 depending on adapter support
	 * - json is stringified. Adapters whose driver serializes JSON parameters itself should return the value as is.
	 */
	formatInsertValue<T>(type: ColumnDataType, value: unknown): T {
		if (value === null || value === undefined) return value as T;

		if (type === "integer" && typeof value === "boolean") {
			if (this.supports("boolean")) return value as T;
			return (value ? 1 : 0) as T;
		}
		if (type === "boolean" && typeof value === "boolean") {
			if (this.supports("boolean")) return value as T;
			return (value ? 1 : 0) as T;
		}
		if (type === "jsonb" || type === "json") {
			return JSON.stringify(value) as T;
		}

		return value as T;
	}
	/**
	 * Handles formatting values returned by the database.
	 *
	 * JSON values are decoded only when the caller identifies the source column
	 * as JSON. Decoding is deliberately limited to one serialization layer so
	 * JSON-looking strings nested inside a stored value remain strings.
	 */
	formatResultValue<T>(type: ColumnDataType, value: unknown): T {
		if (value === null || value === undefined) return value as T;

		if ((type === "jsonb" || type === "json") && typeof value === "string") {
			return JSON.parse(value) as T;
		}

		return value as T;
	}
	getDataType(
		type: keyof DatabaseConfig["dataTypes"],
		...args: unknown[]
	): ColumnDataType {
		const dataType = this.config.dataTypes[type];
		if (typeof dataType === "function") {
			// @ts-expect-error
			return dataType(...args);
		}
		return dataType;
	}
	/**
	 * A helper for extending a column definition based on auto increment support
	 */
	primaryKeyColumnBuilder(col: ColumnDefinitionBuilder) {
		return this.supports("autoIncrement")
			? col.primaryKey().autoIncrement()
			: col.primaryKey();
	}
	supports(key: keyof DatabaseConfig["support"]) {
		return this.config.support[key];
	}
	getDefault<
		T extends keyof DatabaseConfig["defaults"],
		K extends keyof DatabaseConfig["defaults"][T] | undefined = undefined,
	>(
		type: T,
		key?: K,
	): K extends keyof DatabaseConfig["defaults"][T]
		? DatabaseConfig["defaults"][T][K]
		: DatabaseConfig["defaults"][T] {
		const defaultValue = this.config.defaults[type];
		return (
			key ? defaultValue[key] : defaultValue
		) as K extends keyof DatabaseConfig["defaults"][T]
			? DatabaseConfig["defaults"][T][K]
			: DatabaseConfig["defaults"][T];
	}

	/**
	 * Registers external (plugin/project) migrations, replacing any previously
	 * registered set. These are merged with the core migrations.
	 */
	registerExternalMigrations(migrations: Record<string, ExternalMigration>) {
		for (const name of Object.keys(migrations)) {
			if (!constants.db.externalMigrationKeyRegex.test(name)) {
				throw new LucidError({
					message: `External migration "${name}" must start with a 13 digit timestamp, eg. "1751400000000-example".`,
				});
			}
		}
		this.externalMigrations = migrations;
	}
	/**
	 * Registers external migration names without loading handlers, so servers report pending and
	 * applied migrations correctly.
	 */
	registerKnownExternalMigrations(names: string[]) {
		this.knownExternalMigrations = names;
	}
	/**
	 * Runs pending Lucid-owned migrations without crossing into the external
	 * phase. Keeping the full provider registered preserves valid Kysely history
	 * when a newer core migration is added after external migrations have run.
	 */
	async migrateCoreToLatest(connection: DatabaseConnection) {
		const status = await this.getMigrationStatus(connection.client);
		this.assertMigrationHistory(status);
		const targetMigration = status.pendingCore.at(-1);
		if (!targetMigration) return;

		const migrator = await this.createMigrator(connection);
		this.handleMigrationResult(await migrator.migrateTo(targetMigration));
	}

	/** Runs pending plugin and project migrations after Lucid schema setup. */
	async migrateExternalToLatest(
		connection: DatabaseConnection,
		context: ServiceContext,
	) {
		const status = await this.getMigrationStatus(connection.client);
		this.assertMigrationHistory(status);
		if (status.pendingCore.length > 0) {
			throw new LucidError({
				message:
					"External migrations cannot run while Lucid schema migrations are pending.",
			});
		}
		if (status.pendingExternal.length === 0) return;

		const migrator = await this.createMigrator(connection, context);
		this.handleMigrationResult(await migrator.migrateToLatest());
	}

	/**
	 * Creates the shared Kysely migrator used by forward migrations and rollback.
	 * External definitions are bound to a transaction on Kysely's migration-scoped
	 * client, while retaining all other service context state.
	 */
	async createMigrator(
		connection: DatabaseConnection,
		context?: ServiceContext,
	): Promise<Migrator> {
		const status = await this.getMigrationStatus(connection.client);
		const migrations = this.createMigrations(status.retired, context);

		return new Migrator({
			db: connection.client,
			provider: {
				async getMigrations() {
					return migrations;
				},
			},
			migrationTableName: constants.db.migrationTable,
			migrationLockTableName: constants.db.migrationLockTable,
			//* a future core migration is allowed to sort before an already executed external migration
			allowUnorderedMigrations: true,
		});
	}

	private handleMigrationResult({ error, results }: MigrationResultSet) {
		if (results) {
			for (const result of results) {
				if (result.status === "Success") {
					logger.debug({
						message: `"${result.migrationName}" was executed successfully`,
						scope: constants.logScopes.migrations,
					});
				} else if (result.status === "Error") {
					logger.error({
						message: `failed to execute migration "${result.migrationName}"`,
						scope: constants.logScopes.migrations,
					});
				}
			}
		}

		if (error) {
			const errorData =
				typeof error === "object" &&
				error !== null &&
				"errors" in error &&
				typeof error.errors === "object" &&
				error.errors !== null
					? (error.errors as Record<string, unknown>)
					: undefined;

			if (
				error instanceof Error &&
				error.message.includes("previously executed migration") &&
				error.message.includes("is missing")
			) {
				throw new LucidError({
					message: `${error.message}. A Lucid migration that has already run is no longer registered - check the installed @lucidcms/core version matches the database.`,
					data: errorData,
				});
			}

			throw new LucidError({
				message:
					error instanceof Error
						? error?.message
						: translate("server:core.database.migrations.failed"),
				data: errorData,
			});
		}
	}

	/** Prevents phase-specific no-op paths from bypassing history validation. */
	private assertMigrationHistory(status: DatabaseMigrationStatus) {
		if (status.missing.length === 0) return;

		throw new LucidError({
			message: `Previously executed Lucid migrations are no longer registered: ${status.missing.join(", ")}. Check the installed @lucidcms/core version matches the database.`,
		});
	}

	/**
	 * Reads migration history once and separates pending Lucid migrations from
	 * pending external migrations so callers can enforce their execution phases.
	 */
	async getMigrationStatus(db: KyselyDb): Promise<DatabaseMigrationStatus> {
		const core = Object.keys(this.coreMigrations).sort();
		const external = [
			...new Set([
				...Object.keys(this.externalMigrations),
				...this.knownExternalMigrations,
			]),
		].sort();
		const registered = [...core, ...external].sort();
		let executed: string[] = [];

		try {
			const executedMigrations = await sql<{ name: string }>`
				SELECT name FROM ${sql.table(constants.db.migrationTable)} ORDER BY ${sql.ref("timestamp")}, name
			`.execute(db);
			executed = executedMigrations.rows.map((row) => row.name);
		} catch (_) {
			//* the migration table does not exist until Kysely first runs
		}

		const executedNames = new Set(executed);
		const registeredNames = new Set(registered);
		const unregistered = executed.filter((name) => !registeredNames.has(name));
		return {
			registered,
			executed,
			pendingCore: core.filter((name) => !executedNames.has(name)),
			pendingExternal: external.filter((name) => !executedNames.has(name)),
			missing: unregistered.filter(
				(name) => !constants.db.externalMigrationKeyRegex.test(name),
			),
			retired: unregistered.filter((name) =>
				constants.db.externalMigrationKeyRegex.test(name),
			),
		};
	}

	/**
	 * Builds Kysely migrations from core definitions and the context-aware
	 * external definitions registered for this config. Retired migrations get
	 * an empty placeholder, so removing a plugin doesn't break the history and
	 * adding it back doesn't run its migrations twice.
	 */
	private createMigrations(
		retired: string[],
		context?: ServiceContext,
	): Record<string, Migration> {
		const migrations = this.coreMigrations;
		for (const name of retired) {
			migrations[name] = { up: async () => {} };
		}

		for (const [name, migration] of Object.entries(this.externalMigrations)) {
			const down = migration.down;
			migrations[name] = {
				up: async (db) => {
					if (!context) {
						throw new LucidError({
							message: `A service context is required to execute external migration "${name}".`,
						});
					}
					const migrationContext = context;

					return this.runExternalMigration(db as KyselyDb, (database) => {
						const scoped: ServiceContext = {
							...migrationContext,
							db: migrationContext.db.withKysely(database),
						};
						return migration.up({
							context: scoped,
							toolkit: createToolkit(scoped),
						});
					});
				},
				down: down
					? async (db) => {
							if (!context) {
								throw new LucidError({
									message: `A service context is required to execute external migration "${name}".`,
								});
							}
							const migrationContext = context;

							return this.runExternalMigration(db as KyselyDb, (database) => {
								const scoped: ServiceContext = {
									...migrationContext,
									db: migrationContext.db.withKysely(database),
								};
								return down({
									context: scoped,
									toolkit: createToolkit(scoped),
								});
							});
						}
					: undefined,
			};
		}

		return migrations;
	}

	/**
	 * Ensures external migrations are transactional, including SQLite and libSQL where Kysely does
	 * not open a transaction.
	 */
	private runExternalMigration(
		db: KyselyDb,
		run: (database: KyselyDb) => Promise<void>,
	): Promise<void> {
		return db.isTransaction ? run(db) : db.transaction().execute(run);
	}

	/** Core migration definitions keyed in their fixed execution order. */
	private get coreMigrations(): Record<string, Migration> {
		const migrations: Record<string, Migration> = {
			"00000001-locales": Migration00000001(this),
			"00000002-options": Migration00000002(this),
			"00000003-users-and-permissions": Migration00000003(this),
			"00000004-jobs": Migration00000004(this),
			"00000005-emails": Migration00000005(this),
			"00000006-media": Migration00000006(this),
			"00000007-collections": Migration00000007(this),
			"00000008-integrations": Migration00000008(this),
			"00000009-share-link": Migration00000009(this),
			"00000010-notifications": Migration00000010(this),
			"00000011-lucid-remote-connections": Migration00000011(this),
			"00000012-ai-generations": Migration00000012(this),
			"00000013-preview-sessions": Migration00000013(this),
			"00000014-agent": Migration00000014(this),
		};

		return migrations;
	}
	abstract readonly limits: DatabaseLimits;
	/** Reserves fixed parameters and caps the work performed by each query. */
	getQueryBatchSize(options: QueryBatchOptions): number {
		return getQueryBatchSize(this.limits.maxQueryParameters, options);
	}
}
