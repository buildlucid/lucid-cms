import type { Kysely } from "kysely";
import type DatabaseAdapter from "../adapter-base.js";
import type { MigrationFn } from "../types.js";

const Migration00000005: MigrationFn = (adapter: DatabaseAdapter) => {
	return {
		async up(db: Kysely<unknown>) {
			await db.schema
				.createTable("lucid_emails")
				.addColumn("id", adapter.getDataType("primary"), (col) =>
					adapter.primaryKeyColumnBuilder(col),
				)
				.addColumn("from_address", adapter.getDataType("text"), (col) =>
					col.notNull(),
				)
				.addColumn("from_name", adapter.getDataType("text"), (col) =>
					col.notNull(),
				)
				.addColumn("subject", adapter.getDataType("text"), (col) =>
					col.notNull(),
				)
				.addColumn("template", adapter.getDataType("text"), (col) =>
					col.notNull(),
				)
				.addColumn("priority", adapter.getDataType("text"), (col) =>
					col.notNull().defaultTo("normal"),
				)
				.addColumn("headers", adapter.getDataType("json"))
				.addColumn("reply_to", adapter.getDataType("json"))
				.addColumn("data", adapter.getDataType("json"))
				.addColumn("storage_strategy", adapter.getDataType("json"))
				.addColumn("type", adapter.getDataType("text"), (col) => col.notNull()) // 'internal' or 'external'
				.addColumn("is_system", adapter.getDataType("boolean"), (col) =>
					col
						.notNull()
						.defaultTo(
							adapter.formatDefaultValue(
								"boolean",
								adapter.getDefault("boolean", "false"),
							),
						),
				)
				.addColumn("current_status", adapter.getDataType("text"), (col) =>
					col.notNull(),
				) // 'pending', 'delivered', 'failed'
				.addColumn("attempt_count", adapter.getDataType("integer"), (col) =>
					col.notNull().defaultTo(0),
				)
				.addColumn("last_attempted_at", adapter.getDataType("timestamp"))
				.addColumn("created_at", adapter.getDataType("timestamp"), (col) =>
					col.defaultTo(
						adapter.formatDefaultValue(
							"timestamp",
							adapter.getDefault("timestamp", "now"),
						),
					),
				)
				.addColumn("updated_at", adapter.getDataType("timestamp"), (col) =>
					col.defaultTo(
						adapter.formatDefaultValue(
							"timestamp",
							adapter.getDefault("timestamp", "now"),
						),
					),
				)
				.execute();

			await db.schema
				.createTable("lucid_email_attachments")
				.addColumn("id", adapter.getDataType("primary"), (col) =>
					adapter.primaryKeyColumnBuilder(col),
				)
				.addColumn("email_id", adapter.getDataType("integer"), (col) =>
					col.references("lucid_emails.id").onDelete("cascade").notNull(),
				)
				.addColumn("type", adapter.getDataType("text"), (col) => col.notNull())
				.addColumn("url", adapter.getDataType("text"), (col) => col.notNull())
				.addColumn("filename", adapter.getDataType("text"), (col) =>
					col.notNull(),
				)
				.addColumn("content_type", adapter.getDataType("text"))
				.addColumn("disposition", adapter.getDataType("text"), (col) =>
					col.notNull(),
				)
				.addColumn("content_id", adapter.getDataType("text"))
				.addColumn("order", adapter.getDataType("integer"), (col) =>
					col.notNull(),
				)
				.addColumn("created_at", adapter.getDataType("timestamp"), (col) =>
					col.defaultTo(
						adapter.formatDefaultValue(
							"timestamp",
							adapter.getDefault("timestamp", "now"),
						),
					),
				)
				.addColumn("updated_at", adapter.getDataType("timestamp"), (col) =>
					col.defaultTo(
						adapter.formatDefaultValue(
							"timestamp",
							adapter.getDefault("timestamp", "now"),
						),
					),
				)
				.execute();

			await db.schema
				.createIndex("idx_lucid_email_attachments_email_id")
				.on("lucid_email_attachments")
				.column("email_id")
				.execute();

			await db.schema
				.createTable("lucid_email_recipients")
				.addColumn("id", adapter.getDataType("primary"), (col) =>
					adapter.primaryKeyColumnBuilder(col),
				)
				.addColumn("email_id", adapter.getDataType("integer"), (col) =>
					col.references("lucid_emails.id").onDelete("cascade").notNull(),
				)
				.addColumn("kind", adapter.getDataType("text"), (col) => col.notNull()) // 'to', 'cc' or 'bcc'
				.addColumn("address", adapter.getDataType("text"), (col) =>
					col.notNull(),
				)
				.addColumn("name", adapter.getDataType("text"))
				.addColumn("delivery_status", adapter.getDataType("text"), (col) =>
					col.notNull(),
				)
				.addColumn("message", adapter.getDataType("text"))
				.addColumn("last_event_at", adapter.getDataType("timestamp"))
				.addColumn("created_at", adapter.getDataType("timestamp"), (col) =>
					col.defaultTo(
						adapter.formatDefaultValue(
							"timestamp",
							adapter.getDefault("timestamp", "now"),
						),
					),
				)
				.addColumn("updated_at", adapter.getDataType("timestamp"), (col) =>
					col.defaultTo(
						adapter.formatDefaultValue(
							"timestamp",
							adapter.getDefault("timestamp", "now"),
						),
					),
				)
				.execute();

			await db.schema
				.createIndex("idx_lucid_email_recipients_email_id")
				.on("lucid_email_recipients")
				.column("email_id")
				.execute();

			await db.schema
				.createIndex("idx_lucid_email_recipients_address")
				.on("lucid_email_recipients")
				.column("address")
				.execute();

			await db.schema
				.createTable("lucid_email_transactions")
				.addColumn("id", adapter.getDataType("primary"), (col) =>
					adapter.primaryKeyColumnBuilder(col),
				)
				.addColumn("email_id", adapter.getDataType("integer"), (col) =>
					col.references("lucid_emails.id").onDelete("cascade").notNull(),
				)
				.addColumn("delivery_status", adapter.getDataType("text"), (col) =>
					col.notNull(),
				) // 'pending', 'delivered', 'failed'
				.addColumn("message", adapter.getDataType("text"))
				.addColumn("external_message_id", adapter.getDataType("text"))
				.addColumn("adapter_key", adapter.getDataType("text"), (col) =>
					col.notNull(),
				)
				.addColumn("adapter_data", adapter.getDataType("json"))
				.addColumn("simulate", adapter.getDataType("boolean"), (col) =>
					col
						.notNull()
						.defaultTo(
							adapter.formatDefaultValue(
								"boolean",
								adapter.getDefault("boolean", "false"),
							),
						),
				)
				.addColumn("created_at", adapter.getDataType("timestamp"), (col) =>
					col.defaultTo(
						adapter.formatDefaultValue(
							"timestamp",
							adapter.getDefault("timestamp", "now"),
						),
					),
				)
				.addColumn("updated_at", adapter.getDataType("timestamp"), (col) =>
					col.defaultTo(
						adapter.formatDefaultValue(
							"timestamp",
							adapter.getDefault("timestamp", "now"),
						),
					),
				)
				.execute();

			await db.schema
				.createIndex("idx_lucid_email_transactions_email_id")
				.on("lucid_email_transactions")
				.column("email_id")
				.execute();

			await db.schema
				.createIndex("idx_lucid_email_transactions_external_message_id")
				.on("lucid_email_transactions")
				.column("external_message_id")
				.execute();
		},
		async down(_db: Kysely<unknown>) {},
	};
};
export default Migration00000005;
