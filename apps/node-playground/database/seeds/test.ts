import { defineSeed, LucidError } from "@lucidcms/core";
import type { TestOrganizationTable } from "../../src/tables/test-organizations.js";

const testSeed = defineSeed({
	run: async ({ context }) => {
		const now = new Date().toISOString();

		const result = await context.db
			.query("seed.test-organizations.upsert", (db) =>
				db
					.$extendTables<{ "test-organizations": TestOrganizationTable }>()
					.insertInto("test-organizations")
					.values({
						name: "Lucid CMS",
						createdAt: now,
						updatedAt: now,
					})
					.onConflict((conflict) =>
						conflict.column("name").doUpdateSet({ updatedAt: now }),
					),
			)
			.many();
		if (result.error) throw new LucidError(result.error);
	},
});

export default testSeed;
