import type { KyselyPlugin } from "kysely";
import type DatabaseAdapter from "../adapter-base.js";
import type { KyselyDB } from "../types.js";
import { codecs } from "./codecs/index.js";
import {
	executeManagedQuery,
	type ManagedExecution,
	ManagedQuery,
	type QueryExecutionOptions,
	type QueryFactory,
} from "./query/executor.js";
import LucidDatabaseFunctions from "./query/expressions.js";
import LucidQueryPlugin from "./query/plugin.js";
import type {
	ResolvedTableDefinition,
	TableDefinition,
} from "./table/definition.js";
import TableRegistry from "./table/registry.js";

export type LucidDatabaseOptions = {
	client: KyselyDB;
	adapter: DatabaseAdapter;
} & (
	| { tables?: readonly TableDefinition[]; registry?: never }
	| {
			/** An existing registry to share, so clients for new connections skip resolving every table again. */
			registry: TableRegistry;
			tables?: never;
	  }
);

type QueryOptions = Omit<QueryExecutionOptions, "method">;

/** Runs queued callbacks in order and collects their errors. */
const runQueued = async (callbacks: Array<() => Promise<unknown>>) => {
	const failures: unknown[] = [];
	for (const callback of callbacks) {
		try {
			await callback();
		} catch (error) {
			failures.push(error);
		}
	}
	return failures;
};

/**
 * Lucid's managed database client. Use `query()` for logged, formatted and
 * optionally validated Kysely queries, or `kysely` as the lower-level escape
 * hatch.
 */
export default class LucidDatabase {
	readonly adapter: DatabaseAdapter;
	readonly fn: LucidDatabaseFunctions;
	readonly kysely: KyselyDB;
	readonly tables: TableRegistry;
	/** Work queued with `afterCommit` until this client's transaction commits. */
	private readonly commitCallbacks: Array<() => Promise<unknown>> = [];
	/** Work queued with `afterRollback` in case this client's transaction rolls back. */
	private readonly rollbackCallbacks: Array<() => Promise<unknown>> = [];
	/** Set on commit so callbacks queued after commit run immediately. */
	private committed = false;
	/** The parent client of a transaction, savepoint or plugin copy. */
	private readonly opener?: LucidDatabase;
	/**
	 * Forwards callbacks to the parent after keepCallbacks or when using a transaction's plugin copy.
	 */
	private forwardsTo?: LucidDatabase;
	private constructor(
		options: LucidDatabaseOptions,
		internals?: {
			pluginsApplied: boolean;
			opener?: LucidDatabase;
			forwardsTo?: LucidDatabase;
		},
	) {
		this.opener = internals?.opener;
		this.forwardsTo = internals?.forwardsTo;
		this.adapter = options.adapter;
		this.tables =
			options.registry ?? new TableRegistry(options.adapter, options.tables);
		this.fn = new LucidDatabaseFunctions(options.adapter);
		this.kysely = internals?.pluginsApplied
			? options.client
			: options.client.withPlugin(
					new LucidQueryPlugin(options.adapter, this.tables),
				);
	}
	static create(options: LucidDatabaseOptions): LucidDatabase {
		return new LucidDatabase(options);
	}
	get isTransaction(): boolean {
		return this.kysely.isTransaction;
	}
	/** The client outside this one's transaction, for work queued with `afterCommit` that queries once it commits. */
	get outsideTransaction(): LucidDatabase {
		return this.opener?.outsideTransaction ?? this;
	}
	/** The outermost transaction's client, whose commit saves this one's work, or this client outside a transaction. */
	get rootTransaction(): LucidDatabase {
		return this.opener?.isTransaction ? this.opener.rootTransaction : this;
	}
	/** The client whose queues hold the `afterCommit` and `afterRollback` work queued here. */
	private get queueOwner(): LucidDatabase {
		return this.forwardsTo?.queueOwner ?? this;
	}
	registerTable(definition: TableDefinition | ResolvedTableDefinition) {
		if ("resolve" in definition) this.tables.register(definition);
		else this.tables.registerResolved(definition);
		return this;
	}
	/** Decodes one row using only codecs registered for the specified table. */
	decodeTableRow<Row>(tableName: string, row: Row): Row {
		if (row === null || typeof row !== "object" || Array.isArray(row))
			return row;
		const table = this.tables.resolve(tableName);
		if (!table) return row;
		const decoded = { ...(row as Record<string, unknown>) };

		for (const [columnName, column] of Object.entries(table.columns)) {
			if (!column.codec.decodes || !(columnName in decoded)) continue;
			decoded[columnName] = column.codec.decode(decoded[columnName], {
				adapter: this.adapter,
				columnType: column.dataType,
			});
		}

		return decoded as Row;
	}
	/** Decodes a table-row array, accepting either driver-native or serialized JSON. */
	decodeTableRows<Row>(tableName: string, rows: Row[] | string): Row[] {
		const decodedRows = codecs.json.decode(rows, { adapter: this.adapter });
		if (!Array.isArray(decodedRows)) return [];
		return decodedRows.map((row) => this.decodeTableRow(tableName, row));
	}
	/** Rebinds a raw Kysely client and installs Lucid's query plugin. */
	withKysely(client: KyselyDB): LucidDatabase {
		return new LucidDatabase({
			client,
			adapter: this.adapter,
			registry: this.tables,
		});
	}
	/**
	 * Adds a Kysely plugin to a copy. Inside a transaction, the copy shares its callback queues.
	 */
	withPlugin(plugin: KyselyPlugin): LucidDatabase {
		const transaction = this.isTransaction ? this : undefined;
		return new LucidDatabase(
			{
				client: this.kysely.withPlugin(plugin),
				adapter: this.adapter,
				registry: this.tables,
			},
			{ pluginsApplied: true, opener: transaction, forwardsTo: transaction },
		);
	}
	/** Rebinds a transaction created by this database's codec-aware client. */
	withTransaction(client: KyselyDB): LucidDatabase {
		return new LucidDatabase(
			{ client, adapter: this.adapter, registry: this.tables },
			{ pluginsApplied: true, opener: this },
		);
	}
	/**
	 * Builds a managed Kysely query. Finish with `many()` or `first()` to execute
	 * it and optionally validate the returned rows.
	 *
	 * @example
	 * const result = await context.db
	 * 	.query("plugin.events.find", (db) =>
	 * 		db
	 * 			.$extendTables<{ plugin_events: EventRow }>()
	 * 			.selectFrom("plugin_events")
	 * 			.selectAll(),
	 * 	)
	 * 	.many({ schema: eventSchema });
	 */
	query<Output>(
		method: string,
		query: QueryFactory<Output>,
		options: QueryOptions = {},
	): ManagedQuery<Output> {
		return new ManagedQuery({
			query: () => query(this.kysely),
			options: {
				method,
				tableName: options.tableName,
			},
			run: executeManagedQuery,
		});
	}
	/** Executes arbitrary repository work through the shared Lucid envelope. */
	execute<T>(
		execute: () => Promise<T>,
		options: QueryExecutionOptions,
	): Promise<ManagedExecution<T>> {
		return executeManagedQuery(execute, options);
	}
	/**
	 * Runs `callback` once the current transaction commits, or straight away outside one. Use it for
	 * side effects other requests shouldn't act on before the change is saved, such as clearing a
	 * cache.
	 */
	async afterCommit(callback: () => Promise<unknown>): Promise<void> {
		if (!this.isTransaction || this.queueOwner.committed) {
			await callback();
			return;
		}
		this.queueOwner.commitCallbacks.push(callback);
	}
	/** Runs `afterCommit` callbacks and returns their errors to the caller. */
	async runCommitCallbacks(): Promise<unknown[]> {
		this.committed = true;
		this.rollbackCallbacks.length = 0;
		return runQueued(this.commitCallbacks.splice(0));
	}
	/**
	 * Runs `callback` if the current transaction rolls back, such as to move back a file renamed for
	 * a change that wasn't saved. Outside a transaction there is nothing to roll back, so it never
	 * runs. A savepoint rolled back on its own doesn't run it, and its callbacks are dropped if the
	 * outer transaction commits, unless the savepoint queues its own with `withOwnCallbacks`.
	 */
	afterRollback(callback: () => Promise<unknown>): void {
		if (this.isTransaction) this.queueOwner.rollbackCallbacks.push(callback);
	}
	/** Runs `afterRollback` callbacks in reverse order and returns their errors to the caller. */
	async runRollbackCallbacks(): Promise<unknown[]> {
		this.commitCallbacks.length = 0;
		return runQueued(this.rollbackCallbacks.splice(0).reverse());
	}
	/**
	 * A client in this one's transaction that queues its own `afterCommit` and `afterRollback` work,
	 * for a savepoint whose work should only join this transaction's if it's kept. Kept work moves
	 * across with `keepCallbacks`; work rolled back runs `runRollbackCallbacks` instead.
	 */
	withOwnCallbacks(): LucidDatabase {
		return new LucidDatabase(
			{ client: this.kysely, adapter: this.adapter, registry: this.tables },
			{ pluginsApplied: true, opener: this },
		);
	}
	/**
	 * Moves this client's queued work to the client it was opened from, once its savepoint is kept.
	 * Work queued here afterwards, such as by a hook that held on to this client, goes there too.
	 */
	keepCallbacks(): void {
		if (!this.opener) return;
		this.forwardsTo = this.opener;
		const owner = this.opener.queueOwner;
		owner.commitCallbacks.push(...this.commitCallbacks.splice(0));
		owner.rollbackCallbacks.push(...this.rollbackCallbacks.splice(0));
	}
}

export const createLucidDatabase = (options: LucidDatabaseOptions) =>
	LucidDatabase.create(options);
