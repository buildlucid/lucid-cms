import { defineMigration } from "@lucidcms/core";

const organizationsMigration = defineMigration({
	up: async ({ context }) => {
		await context.db.kysely.schema
			.createTable("test-organizations")
			.addColumn("name", context.config.db.getDataType("text"), (col) =>
				col.unique().notNull().primaryKey(),
			)
			.addColumn(
				"createdAt",
				context.config.db.getDataType("timestamp"),
				(col) => col.notNull().defaultTo(new Date()),
			)
			.addColumn(
				"updatedAt",
				context.config.db.getDataType("timestamp"),
				(col) => col.notNull().defaultTo(new Date()),
			)
			.execute();
	},
	down: async ({ context }) => {
		await context.db.kysely.schema.dropTable("test-organizations").execute();
	},
});

export default organizationsMigration;
