import { SqliteAdapter } from "@lucidcms/sqlite";
import { expect, test } from "vitest";
import z from "zod";
import defineCoreTable from "./define-core-table.js";

declare module "../types.js" {
	interface LucidDb {
		lucid_core_table_type_test: {
			id: number;
			value: string;
		};
	}
}

// @ts-expect-error Core table schemas must match their declared row values.
defineCoreTable("lucid_core_table_type_test", {
	columns: {
		id: { schema: z.number(), type: "primary" },
		value: { schema: z.record(z.string(), z.string()), type: "text" },
	},
});

test("builds the repository schema from columns and results", () => {
	const table = defineCoreTable("lucid_core_table_type_test", {
		columns: {
			id: { schema: z.number(), type: "primary" },
			value: { schema: z.string(), type: "text" },
		},
		results: {
			total: { schema: z.number() },
		},
	});

	const resolved = table.resolve(new SqliteAdapter({ database: ":memory:" }));
	expect(resolved.columns.id?.dataType).toBe("integer");
	expect(
		resolved.schema?.safeParse({ id: 1, value: "a", total: 2 }).success,
	).toBe(true);
	expect(
		resolved.schema?.safeParse({ id: 1, value: "a", total: "2" }).success,
	).toBe(false);
});
