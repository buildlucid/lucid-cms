import { defineMigration } from "@lucidcms/core";
import { RECORDS_TABLE } from "../constants.js";

export default defineMigration({
	async up({ context }) {
		const schema = context.db.kysely.schema;
		const text = context.config.db.getDataType("text");

		await schema
			.createTable(RECORDS_TABLE)
			.addColumn("event_id", text, (column) => column.primaryKey())
			.addColumn("consent_id", text, (column) => column.notNull())
			.addColumn("created_at", text, (column) => column.notNull())
			.addColumn("action", text, (column) => column.notNull())
			.addColumn("choices", text, (column) => column.notNull())
			.addColumn("policy", text, (column) => column.notNull())
			.execute();

		await schema
			.createIndex(`idx_${RECORDS_TABLE}_retention`)
			.on(RECORDS_TABLE)
			.column("created_at")
			.execute();
	},
	async down({ context }) {
		await context.db.kysely.schema.dropTable(RECORDS_TABLE).execute();
	},
});
