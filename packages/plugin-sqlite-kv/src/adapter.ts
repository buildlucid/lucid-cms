import { mkdir } from "node:fs/promises";
import path from "node:path";
import {
	DEFAULT_KV_PREFIX,
	getKvPrefix,
	pluginDirectory,
	resolveKvKey,
} from "@lucidcms/core/extension";
import type {
	KvAdapterInstance,
	KvAdapterOptions,
	KvDeleteManyParams,
	KvGetManyParams,
	KvGetParams,
	KvIncrementParams,
	KvIncrementResult,
	KvKeyInput,
	KvSetInput,
	KvSetManyParams,
	KvSetParams,
	ServiceContext,
} from "@lucidcms/core/types";
import Database from "better-sqlite3";
import { ADAPTER_KEY, PLUGIN_KEY } from "./constants.js";

const MILLISECONDS_PER_SECOND = 1000;
const CLEANUP_INTERVAL_MS = 5 * 60 * MILLISECONDS_PER_SECOND;
const DATABASE_FILENAME = "kv.db";

type SqliteDatabase = import("better-sqlite3").Database;
type SqliteStatement<
	BindParameters extends unknown[] = unknown[],
	Result = unknown,
> = import("better-sqlite3").Statement<BindParameters, Result>;

type SqliteStatements = {
	get: SqliteStatement<[string, number], { value: string }>;
	set: SqliteStatement<[string, string, number | null]>;
	has: SqliteStatement<[string, number]>;
	incrementGet: SqliteStatement<
		[string, number],
		{ value: string; expires_at: number | null }
	>;
	delete: SqliteStatement<[string]>;
	clearAll: SqliteStatement;
	clearPrefix: SqliteStatement<[string]>;
	cleanExpired: SqliteStatement<[number]>;
};

type SetManyTransaction = (
	items: Array<KvSetInput>,
	setOptions?: Omit<KvSetManyParams, "items">,
) => void;
type DeleteManyTransaction = (
	keys: KvKeyInput[],
	keyOptions?: Omit<KvDeleteManyParams, "keys">,
) => void;
type IncrementTransaction = (
	key: string,
	incrementOptions?: Omit<KvIncrementParams, "key">,
) => KvIncrementResult;

/** Creates KV storage backed by Lucid's SQLite-compatible database. */
const sqliteKvAdapter = (options: KvAdapterOptions = {}): KvAdapterInstance => {
	const prefix = options.prefix ?? DEFAULT_KV_PREFIX;
	const keyPrefix = getKvPrefix(prefix);
	let database: SqliteDatabase | undefined;
	let statements: SqliteStatements | undefined;
	let setManyTransaction: SetManyTransaction | undefined;
	let deleteManyTransaction: DeleteManyTransaction | undefined;
	let incrementTransaction: IncrementTransaction | undefined;
	let cleanupInterval: NodeJS.Timeout | undefined;

	const resolveSqliteKey = (
		key: string,
		keyOptions?: {
			hash?: boolean;
		},
	) => resolveKvKey(key, keyOptions, { prefix });

	const getExpiresAt = (
		setOptions?:
			| Omit<KvSetParams, "key" | "value">
			| Omit<KvIncrementParams, "key">,
	) => {
		let expiresAt: number | null = null;

		if (setOptions?.ttlSeconds) {
			expiresAt = Date.now() + setOptions.ttlSeconds * MILLISECONDS_PER_SECOND;
		} else if (setOptions?.expiresAtSeconds) {
			expiresAt = setOptions.expiresAtSeconds * MILLISECONDS_PER_SECOND;
		}

		return expiresAt;
	};

	const serialize = (value: unknown) =>
		typeof value === "string" ? value : JSON.stringify(value);

	const getValue = <R>(value: string): R => {
		try {
			return JSON.parse(value) as R;
		} catch {
			return value as R;
		}
	};

	const getStatements = () => {
		if (!statements) {
			throw new Error("SQLite KV adapter has not been initialized.");
		}
		return statements;
	};

	const setValue = (
		key: string,
		value: unknown,
		setOptions?: Omit<KvSetParams, "key" | "value">,
	) => {
		getStatements().set.run(
			resolveSqliteKey(key, setOptions),
			serialize(value),
			getExpiresAt(setOptions),
		);
	};

	return {
		type: "kv-adapter",
		key: ADAPTER_KEY,
		local: true,
		lifecycle: {
			init: async () => {
				if (database?.open) return;

				const directory = pluginDirectory(PLUGIN_KEY);
				await mkdir(directory, { recursive: true });
				const databasePath = path.join(directory, DATABASE_FILENAME);
				const nextDatabase = new Database(databasePath, {});

				nextDatabase.pragma("journal_mode = WAL");
				nextDatabase.pragma("synchronous = NORMAL");

				nextDatabase.exec(`
					CREATE TABLE IF NOT EXISTS kv (
						key TEXT PRIMARY KEY,
						value TEXT NOT NULL,
						expires_at INTEGER
					);
					CREATE INDEX IF NOT EXISTS kv_expires_at_index ON kv(expires_at) WHERE expires_at IS NOT NULL;
				`);

				const nextStatements: SqliteStatements = {
					get: nextDatabase.prepare(
						"SELECT value FROM kv WHERE key = ? AND (expires_at IS NULL OR expires_at > ?)",
					),
					set: nextDatabase.prepare(
						"INSERT OR REPLACE INTO kv (key, value, expires_at) VALUES (?, ?, ?)",
					),
					has: nextDatabase.prepare(
						"SELECT 1 FROM kv WHERE key = ? AND (expires_at IS NULL OR expires_at > ?)",
					),
					incrementGet: nextDatabase.prepare(
						"SELECT value, expires_at FROM kv WHERE key = ? AND (expires_at IS NULL OR expires_at > ?)",
					),
					delete: nextDatabase.prepare("DELETE FROM kv WHERE key = ?"),
					clearAll: nextDatabase.prepare("DELETE FROM kv"),
					clearPrefix: nextDatabase.prepare(
						"DELETE FROM kv WHERE instr(key, ?) = 1",
					),
					cleanExpired: nextDatabase.prepare(
						"DELETE FROM kv WHERE expires_at IS NOT NULL AND expires_at <= ?",
					),
				};

				statements = nextStatements;
				setManyTransaction = nextDatabase.transaction(
					(
						items: Array<KvSetInput>,
						setOptions?: Omit<KvSetManyParams, "items">,
					) => {
						for (const item of items) {
							const { key, value, ...itemOptions } = item;
							setValue(key, value, {
								...(setOptions ?? {}),
								...itemOptions,
							});
						}
					},
				);
				deleteManyTransaction = nextDatabase.transaction(
					(
						keys: KvKeyInput[],
						keyOptions?: Omit<KvDeleteManyParams, "keys">,
					) => {
						for (const input of keys) {
							const { key, ...perKeyOptions } =
								typeof input === "string"
									? { key: input, ...(keyOptions ?? {}) }
									: { ...(keyOptions ?? {}), ...input };
							nextStatements.delete.run(resolveSqliteKey(key, perKeyOptions));
						}
					},
				);
				const increment = nextDatabase.transaction(
					(
						key: string,
						incrementOptions?: Omit<KvIncrementParams, "key">,
					): KvIncrementResult => {
						const now = Date.now();
						const resolvedKey = resolveSqliteKey(key, incrementOptions);
						const row = nextStatements.incrementGet.get(resolvedKey, now);
						const currentValue =
							row === undefined ? 0 : Number.parseInt(row.value, 10);
						const value = Number.isFinite(currentValue) ? currentValue + 1 : 1;
						const expiresAt = row?.expires_at ?? getExpiresAt(incrementOptions);

						nextStatements.set.run(resolvedKey, String(value), expiresAt);

						return {
							value,
							ttlSeconds:
								expiresAt === null
									? undefined
									: Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000)),
						};
					},
				);
				//* it reads the count before writing it, so it takes the write lock first: a read upgraded to a
				//* write fails at once, without waiting, when another process sharing the file wrote meanwhile
				incrementTransaction = (key, incrementOptions) =>
					increment.immediate(key, incrementOptions);
				cleanupInterval = setInterval(() => {
					nextStatements.cleanExpired.run(Date.now());
				}, CLEANUP_INTERVAL_MS);

				if (cleanupInterval.unref) cleanupInterval.unref();

				database = nextDatabase;
			},
			destroy: async () => {
				if (cleanupInterval) {
					clearInterval(cleanupInterval);
					cleanupInterval = undefined;
				}
				if (database?.open) {
					database.close();
				}
				database = undefined;
				statements = undefined;
				setManyTransaction = undefined;
				deleteManyTransaction = undefined;
				incrementTransaction = undefined;
			},
		},
		get: async <R>(
			_context: ServiceContext,
			params: KvGetParams,
		): Promise<R | null> => {
			const { key, ...kvOptions } = params;
			const resolvedKey = resolveSqliteKey(key, kvOptions);
			const row = getStatements().get.get(resolvedKey, Date.now());

			if (!row) return null;

			return getValue(row.value);
		},
		set: async (_context, params) => {
			const { key, value, ...kvOptions } = params;
			setValue(key, value, kvOptions);
		},
		has: async (_context, params): Promise<boolean> => {
			const { key, ...kvOptions } = params;
			const resolvedKey = resolveSqliteKey(key, kvOptions);
			const row = getStatements().has.get(resolvedKey, Date.now());
			return row !== undefined;
		},
		delete: async (_context, params) => {
			const { key, ...kvOptions } = params;
			const resolvedKey = resolveSqliteKey(key, kvOptions);
			getStatements().delete.run(resolvedKey);
		},
		getMany: async <R>(_context: ServiceContext, params: KvGetManyParams) => {
			const { keys, ...kvOptions } = params;
			return keys.map((input) => {
				const { key, ...keyOptions } =
					typeof input === "string"
						? { key: input, ...kvOptions }
						: { ...kvOptions, ...input };
				const row = getStatements().get.get(
					resolveSqliteKey(key, keyOptions),
					Date.now(),
				);

				return {
					key,
					value: row ? getValue<R>(row.value) : null,
				};
			});
		},
		setMany: async (_context, params) => {
			if (!setManyTransaction) {
				throw new Error("SQLite KV adapter has not been initialized.");
			}
			const { items, ...kvOptions } = params;
			setManyTransaction(items, kvOptions);
		},
		deleteMany: async (_context, params) => {
			if (!deleteManyTransaction) {
				throw new Error("SQLite KV adapter has not been initialized.");
			}
			const { keys, ...kvOptions } = params;
			deleteManyTransaction(keys, kvOptions);
		},
		increment: async (_context, params): Promise<KvIncrementResult> => {
			if (!incrementTransaction) {
				throw new Error("SQLite KV adapter has not been initialized.");
			}
			const { key, ...kvOptions } = params;
			return incrementTransaction(key, kvOptions);
		},
		clear: async (_context) => {
			if (keyPrefix) {
				getStatements().clearPrefix.run(keyPrefix);
				return;
			}

			getStatements().clearAll.run();
		},
	};
};

export default sqliteKvAdapter;
