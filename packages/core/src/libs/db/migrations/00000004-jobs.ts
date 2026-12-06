import { type Kysely, sql } from "kysely";
import type DatabaseAdapter from "../adapter-base.js";
import type { MigrationFn } from "../types.js";

const Migration00000004: MigrationFn = (adapter: DatabaseAdapter) => {
	return {
		async up(db: Kysely<unknown>) {
			await db.schema
				.createTable("lucid_jobs")
				.addColumn("id", adapter.getDataType("primary"), (col) =>
					adapter.primaryKeyColumnBuilder(col),
				)
				.addColumn("job_id", adapter.getDataType("text"), (col) =>
					col.notNull(),
				)
				.addColumn("job_key", adapter.getDataType("text"), (col) =>
					col.notNull(),
				)
				.addColumn("job_version", adapter.getDataType("integer"), (col) =>
					col.notNull(),
				)
				.addColumn("trigger_type", adapter.getDataType("text"), (col) =>
					col.notNull().defaultTo("enqueue"),
				)
				.addColumn("schedule_key", adapter.getDataType("text"))
				.addColumn("scheduled_for", adapter.getDataType("timestamp"))
				.addColumn("idempotency_key", adapter.getDataType("text"))
				.addColumn("payload", adapter.getDataType("json"))
				.addColumn("display_data", adapter.getDataType("json"))
				.addColumn("status", adapter.getDataType("text"), (col) =>
					col.notNull().defaultTo("queued"),
				)
				.addColumn("queue_adapter_key", adapter.getDataType("text"), (col) =>
					col.notNull(),
				)
				.addColumn("attempts", adapter.getDataType("integer"), (col) =>
					col.notNull().defaultTo(0),
				)
				.addColumn("max_attempts", adapter.getDataType("integer"), (col) =>
					col.notNull().defaultTo(3),
				)
				.addColumn("available_at", adapter.getDataType("timestamp"), (col) =>
					col
						.notNull()
						.defaultTo(
							adapter.formatDefaultValue(
								"timestamp",
								adapter.getDefault("timestamp", "now"),
							),
						),
				)
				.addColumn("lease_token", adapter.getDataType("text"))
				.addColumn("lease_expires_at", adapter.getDataType("timestamp"))
				.addColumn("heartbeat_at", adapter.getDataType("timestamp"))
				.addColumn("dispatch_status", adapter.getDataType("text"), (col) =>
					col.notNull().defaultTo("pending"),
				)
				.addColumn("dispatch_attempts", adapter.getDataType("integer"), (col) =>
					col.notNull().defaultTo(0),
				)
				.addColumn("next_dispatch_at", adapter.getDataType("timestamp"))
				.addColumn("dispatched_at", adapter.getDataType("timestamp"))
				.addColumn("dispatch_error", adapter.getDataType("text"))
				.addColumn("error_message", adapter.getDataType("text"))
				.addColumn("error_stack", adapter.getDataType("text"))
				.addColumn("created_at", adapter.getDataType("timestamp"), (col) =>
					col
						.notNull()
						.defaultTo(
							adapter.formatDefaultValue(
								"timestamp",
								adapter.getDefault("timestamp", "now"),
							),
						),
				)
				.addColumn("started_at", adapter.getDataType("timestamp"))
				.addColumn("completed_at", adapter.getDataType("timestamp"))
				.addColumn("failed_at", adapter.getDataType("timestamp"))
				.addColumn("canceled_at", adapter.getDataType("timestamp"))
				.addColumn("cancel_requested_at", adapter.getDataType("timestamp"))
				.addColumn(
					"created_by_user_id",
					adapter.getDataType("integer"),
					(col) => col.references("lucid_users.id").onDelete("set null"),
				)
				.addColumn("updated_at", adapter.getDataType("timestamp"), (col) =>
					col
						.notNull()
						.defaultTo(
							adapter.formatDefaultValue(
								"timestamp",
								adapter.getDefault("timestamp", "now"),
							),
						),
				)
				.execute();

			await db.schema
				.createIndex("uniq_lucid_jobs_job_id")
				.unique()
				.on("lucid_jobs")
				.column("job_id")
				.execute();

			await db.schema
				.createIndex("uniq_lucid_jobs_idempotency_key")
				.unique()
				.on("lucid_jobs")
				.column("idempotency_key")
				.execute();

			await db.schema
				.createIndex("idx_lucid_jobs_schedule")
				.on("lucid_jobs")
				.columns(["schedule_key", "scheduled_for"])
				.execute();

			await db.schema
				.createIndex("idx_lucid_jobs_claim")
				.on("lucid_jobs")
				.columns(["status", "available_at"])
				.execute();

			await db.schema
				.createIndex("idx_lucid_jobs_expired_lease")
				.on("lucid_jobs")
				.columns(["status", "lease_expires_at"])
				.execute();

			await db.schema
				.createIndex("idx_lucid_jobs_dispatch")
				.on("lucid_jobs")
				.columns(["dispatch_status", "next_dispatch_at"])
				.execute();

			await db.schema
				.createIndex("idx_lucid_jobs_created_at")
				.on("lucid_jobs")
				.column("created_at")
				.execute();

			await db.schema
				.createIndex("idx_lucid_jobs_completed_retention")
				.on("lucid_jobs")
				.columns(["status", "completed_at"])
				.execute();

			await db.schema
				.createIndex("idx_lucid_jobs_failed_retention")
				.on("lucid_jobs")
				.columns(["status", "failed_at"])
				.execute();

			await db.schema
				.createIndex("idx_lucid_jobs_canceled_retention")
				.on("lucid_jobs")
				.columns(["status", "canceled_at"])
				.execute();

			await db.schema
				.createTable("lucid_job_scheduler")
				.addColumn("id", adapter.getDataType("primary"), (col) =>
					adapter.primaryKeyColumnBuilder(col),
				)
				.addColumn("scheduler_key", adapter.getDataType("text"), (col) =>
					col.notNull(),
				)
				.addColumn("cursor_at", adapter.getDataType("timestamp"))
				.addColumn("updated_at", adapter.getDataType("timestamp"), (col) =>
					col
						.notNull()
						.defaultTo(
							adapter.formatDefaultValue(
								"timestamp",
								adapter.getDefault("timestamp", "now"),
							),
						),
				)
				.execute();

			await db.schema
				.createIndex("uniq_lucid_job_scheduler_scheduler_key")
				.unique()
				.on("lucid_job_scheduler")
				.column("scheduler_key")
				.execute();

			await db.schema
				.createTable("lucid_job_schedule_overrides")
				.addColumn("id", adapter.getDataType("primary"), (col) =>
					adapter.primaryKeyColumnBuilder(col),
				)
				.addColumn("schedule_key", adapter.getDataType("text"), (col) =>
					col.notNull(),
				)
				.addColumn("paused_at", adapter.getDataType("timestamp"), (col) =>
					col.notNull(),
				)
				.addColumn("paused_by_user_id", adapter.getDataType("integer"), (col) =>
					col.references("lucid_users.id").onDelete("set null"),
				)
				.execute();

			await db.schema
				.createIndex("uniq_lucid_job_schedule_overrides_schedule_key")
				.unique()
				.on("lucid_job_schedule_overrides")
				.column("schedule_key")
				.execute();

			await db.schema
				.createTable("lucid_deploy_triggers")
				.addColumn("id", adapter.getDataType("primary"), (col) =>
					adapter.primaryKeyColumnBuilder(col),
				)
				.addColumn("deploy_key", adapter.getDataType("text"), (col) =>
					col.notNull(),
				)
				.addColumn("created_at", adapter.getDataType("timestamp"), (col) =>
					col
						.notNull()
						.defaultTo(
							adapter.formatDefaultValue(
								"timestamp",
								adapter.getDefault("timestamp", "now"),
							),
						),
				)
				.execute();

			await db.schema
				.createIndex("idx_lucid_deploy_triggers_deploy")
				.on("lucid_deploy_triggers")
				.columns(["deploy_key", "created_at"])
				.execute();

			await db.schema
				.createTable("lucid_deploy_runs")
				.addColumn("id", adapter.getDataType("primary"), (col) =>
					adapter.primaryKeyColumnBuilder(col),
				)
				.addColumn("deploy_key", adapter.getDataType("text"), (col) =>
					col.notNull(),
				)
				.addColumn("status", adapter.getDataType("text"), (col) =>
					col.notNull(),
				)
				.addColumn("source", adapter.getDataType("text"), (col) =>
					col.notNull(),
				)
				.addColumn("trigger_count", adapter.getDataType("integer"), (col) =>
					col.notNull().defaultTo(0),
				)
				.addColumn(
					"started_by_user_id",
					adapter.getDataType("integer"),
					(col) => col.references("lucid_users.id").onDelete("set null"),
				)
				.addColumn("agent_run_id", adapter.getDataType("text"))
				.addColumn("external_id", adapter.getDataType("text"))
				.addColumn("url", adapter.getDataType("text"))
				.addColumn("message", adapter.getDataType("text"))
				.addColumn("created_at", adapter.getDataType("timestamp"), (col) =>
					col
						.notNull()
						.defaultTo(
							adapter.formatDefaultValue(
								"timestamp",
								adapter.getDefault("timestamp", "now"),
							),
						),
				)
				.addColumn("started_at", adapter.getDataType("timestamp"))
				.addColumn("expires_at", adapter.getDataType("timestamp"))
				.addColumn("finished_at", adapter.getDataType("timestamp"))
				.execute();

			await db.schema
				.createIndex("idx_lucid_deploy_runs_deploy")
				.on("lucid_deploy_runs")
				.columns(["deploy_key", "created_at"])
				.execute();

			await db.schema
				.createIndex("idx_lucid_deploy_runs_external")
				.on("lucid_deploy_runs")
				.columns(["deploy_key", "external_id"])
				.execute();

			await db.schema
				.createIndex("uniq_lucid_deploy_runs_queued")
				.unique()
				.on("lucid_deploy_runs")
				.column("deploy_key")
				.where(sql<boolean>`status = 'queued'`)
				.execute();

			await db.schema
				.createIndex("uniq_lucid_deploy_runs_active")
				.unique()
				.on("lucid_deploy_runs")
				.column("deploy_key")
				.where(sql<boolean>`status in ('starting', 'running')`)
				.execute();

			await db.schema
				.createIndex("idx_lucid_deploy_runs_finished_retention")
				.on("lucid_deploy_runs")
				.column("finished_at")
				.execute();

			await db.schema
				.createTable("lucid_deploy_overrides")
				.addColumn("id", adapter.getDataType("primary"), (col) =>
					adapter.primaryKeyColumnBuilder(col),
				)
				.addColumn("deploy_key", adapter.getDataType("text"), (col) =>
					col.notNull(),
				)
				.addColumn("disabled_at", adapter.getDataType("timestamp"), (col) =>
					col.notNull(),
				)
				.addColumn(
					"disabled_by_user_id",
					adapter.getDataType("integer"),
					(col) => col.references("lucid_users.id").onDelete("set null"),
				)
				.execute();

			await db.schema
				.createIndex("uniq_lucid_deploy_overrides_deploy_key")
				.unique()
				.on("lucid_deploy_overrides")
				.column("deploy_key")
				.execute();
		},
		async down(_db: Kysely<unknown>) {},
	};
};

export default Migration00000004;
