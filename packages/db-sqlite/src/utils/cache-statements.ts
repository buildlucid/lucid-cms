import type Database from "better-sqlite3";
import type { SqliteDatabase } from "kysely";

/** Bounds cache growth from queries with varying list lengths. */
const STATEMENT_LIMIT = 500;

/**
 * Caches prepared statements to avoid recompiling queries. Busy statements get a fresh copy.
 */
const cacheStatements = (database: Database.Database): SqliteDatabase => {
	const statements = new Map<string, Database.Statement>();

	return {
		close: () => database.close(),
		prepare: (sql) => {
			const cached = statements.get(sql);
			if (cached?.busy) return database.prepare(sql);

			if (cached) {
				//* re-inserted, so the least recently used statement is the first evicted
				statements.delete(sql);
				statements.set(sql, cached);
				return cached;
			}

			const statement = database.prepare(sql);
			statements.set(sql, statement);
			if (statements.size > STATEMENT_LIMIT) {
				const oldest = statements.keys().next().value;
				if (oldest !== undefined) statements.delete(oldest);
			}
			return statement;
		},
	};
};

export default cacheStatements;
