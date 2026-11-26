import type { Kysely } from "kysely";
import type DatabaseAdapter from "../adapter-base.js";
import type { MigrationFn } from "../types.js";

const Migration00000003: MigrationFn = (adapter: DatabaseAdapter) => {
	return {
		async up(db: Kysely<unknown>) {
			await db.schema
				.createTable("lucid_users")
				.addColumn("id", adapter.getDataType("primary"), (col) =>
					adapter.primaryKeyColumnBuilder(col),
				)
				.addColumn("super_admin", adapter.getDataType("boolean"), (col) =>
					col
						.defaultTo(
							adapter.formatDefaultValue(
								"boolean",
								adapter.getDefault("boolean", "false"),
							),
						)
						.notNull(),
				)
				.addColumn("email", adapter.getDataType("text"), (col) =>
					col.notNull().unique(),
				)
				.addColumn("username", adapter.getDataType("text"), (col) =>
					col.notNull().unique(),
				)
				.addColumn("first_name", adapter.getDataType("text"))
				.addColumn("last_name", adapter.getDataType("text"))
				.addColumn("password", adapter.getDataType("text"))
				.addColumn("secret", adapter.getDataType("text"), (col) =>
					col.notNull(),
				)
				.addColumn("two_factor_secret", adapter.getDataType("text"))
				.addColumn("two_factor_pending_secret", adapter.getDataType("text"))
				.addColumn("two_factor_enabled_at", adapter.getDataType("timestamp"))
				.addColumn("two_factor_last_step", adapter.getDataType("integer"))
				.addColumn(
					"two_factor_failed_attempts",
					adapter.getDataType("integer"),
					(col) => col.notNull().defaultTo(0),
				)
				.addColumn(
					"two_factor_attempts_reset_at",
					adapter.getDataType("timestamp"),
				)
				.addColumn("session_version", adapter.getDataType("integer"), (col) =>
					col.notNull().defaultTo(0),
				)
				.addColumn("passkey_user_id", adapter.getDataType("text"), (col) =>
					col.unique(),
				)
				.addColumn(
					"triggered_password_reset",
					adapter.getDataType("boolean"),
					(col) =>
						col.defaultTo(
							adapter.formatDefaultValue(
								"boolean",
								adapter.getDefault("boolean", "false"),
							),
						),
				)
				.addColumn(
					"invitation_accepted",
					adapter.getDataType("boolean"),
					(col) =>
						col.defaultTo(
							adapter.formatDefaultValue(
								"boolean",
								adapter.getDefault("boolean", "false"),
							),
						),
				)
				.addColumn("is_locked", adapter.getDataType("boolean"), (col) =>
					col
						.defaultTo(
							adapter.formatDefaultValue(
								"boolean",
								adapter.getDefault("boolean", "false"),
							),
						)
						.notNull(),
				)
				.addColumn("is_deleted", adapter.getDataType("boolean"), (col) =>
					col.defaultTo(
						adapter.formatDefaultValue(
							"boolean",
							adapter.getDefault("boolean", "false"),
						),
					),
				)
				.addColumn("is_deleted_at", adapter.getDataType("timestamp"))
				.addColumn("deleted_by", adapter.getDataType("integer"), (col) =>
					col.references("lucid_users.id").onDelete("set null"),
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
				.createTable("lucid_user_auth_providers")
				.addColumn("id", adapter.getDataType("primary"), (col) =>
					adapter.primaryKeyColumnBuilder(col),
				)
				.addColumn("user_id", adapter.getDataType("integer"), (col) =>
					col.references("lucid_users.id").onDelete("cascade").notNull(),
				)
				.addColumn("provider_key", adapter.getDataType("text"), (col) =>
					col.notNull(),
				)
				.addColumn("provider_user_id", adapter.getDataType("text"), (col) =>
					col.notNull(),
				)
				.addColumn("linked_at", adapter.getDataType("timestamp"), (col) =>
					col
						.defaultTo(
							adapter.formatDefaultValue(
								"timestamp",
								adapter.getDefault("timestamp", "now"),
							),
						)
						.notNull(),
				)
				.addColumn("metadata", adapter.getDataType("json"))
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
				.createIndex("lucid_user_auth_providers_user_id_index")
				.on("lucid_user_auth_providers")
				.column("user_id")
				.execute();

			await db.schema
				.createIndex("lucid_user_auth_providers_provider_lookup_index")
				.on("lucid_user_auth_providers")
				.columns(["provider_key", "provider_user_id"])
				.execute();

			await db.schema
				.createTable("lucid_roles")
				.addColumn("id", adapter.getDataType("primary"), (col) =>
					adapter.primaryKeyColumnBuilder(col),
				)
				.addColumn("key", adapter.getDataType("text"), (col) => col.unique())
				.addColumn("locked", adapter.getDataType("boolean"), (col) =>
					col
						.notNull()
						.defaultTo(
							adapter.formatDefaultValue(
								"boolean",
								adapter.getDefault("boolean", "false"),
							),
						),
				)
				.addColumn("name", adapter.getDataType("text"), (col) =>
					col.notNull().unique(),
				)
				.addColumn("description", adapter.getDataType("text"))
				.addColumn(
					"require_two_factor",
					adapter.getDataType("boolean"),
					(col) =>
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
				.createTable("lucid_role_permissions")
				.addColumn("id", adapter.getDataType("primary"), (col) =>
					adapter.primaryKeyColumnBuilder(col),
				)
				.addColumn("role_id", adapter.getDataType("integer"), (col) =>
					col.references("lucid_roles.id").onDelete("cascade"),
				)
				.addColumn("permission", adapter.getDataType("text"), (col) =>
					col.notNull(),
				)
				.addColumn("core", adapter.getDataType("boolean"), (col) =>
					col
						.notNull()
						.defaultTo(
							adapter.formatDefaultValue(
								"boolean",
								adapter.getDefault("boolean", "true"),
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
				.createIndex("idx_lucid_role_permissions_role_id")
				.on("lucid_role_permissions")
				.column("role_id")
				.execute();

			await db.schema
				.createTable("lucid_user_roles")
				.addColumn("id", adapter.getDataType("primary"), (col) =>
					adapter.primaryKeyColumnBuilder(col),
				)
				.addColumn("user_id", adapter.getDataType("integer"), (col) =>
					col.references("lucid_users.id").onDelete("cascade"),
				)
				.addColumn("role_id", adapter.getDataType("integer"), (col) =>
					col.references("lucid_roles.id").onDelete("cascade"),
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
				.createIndex("idx_lucid_user_roles_user_id")
				.on("lucid_user_roles")
				.column("user_id")
				.execute();

			await db.schema
				.createIndex("idx_lucid_user_roles_role_id")
				.on("lucid_user_roles")
				.column("role_id")
				.execute();

			await db.schema
				.createTable("lucid_user_tokens")
				.addColumn("id", adapter.getDataType("primary"), (col) =>
					adapter.primaryKeyColumnBuilder(col),
				)
				.addColumn("user_id", adapter.getDataType("integer"), (col) =>
					col.references("lucid_users.id").notNull().onDelete("cascade"),
				)
				.addColumn("token_type", adapter.getDataType("varchar", 255))
				.addColumn("token", adapter.getDataType("varchar", 255), (col) =>
					col.notNull().unique(),
				)
				.addColumn("code", adapter.getDataType("varchar", 255))
				.addColumn("code_attempts", adapter.getDataType("integer"), (col) =>
					col.notNull().defaultTo(0),
				)
				.addColumn("email", adapter.getDataType("text"))
				.addColumn("auth_method", adapter.getDataType("varchar", 255))
				.addColumn("revoked_at", adapter.getDataType("timestamp"))
				.addColumn("revoke_reason", adapter.getDataType("varchar", 255))
				.addColumn("consumed_at", adapter.getDataType("timestamp"))
				.addColumn(
					"replaced_by_token_id",
					adapter.getDataType("integer"),
					(col) => col.references("lucid_user_tokens.id").onDelete("set null"),
				)
				.addColumn("created_at", adapter.getDataType("timestamp"), (col) =>
					col.defaultTo(
						adapter.formatDefaultValue(
							"timestamp",
							adapter.getDefault("timestamp", "now"),
						),
					),
				)
				.addColumn("expiry_date", adapter.getDataType("timestamp"), (col) =>
					col.notNull(),
				)
				.execute();

			await db.schema
				.createIndex("idx_lucid_user_tokens_user_id")
				.on("lucid_user_tokens")
				.column("user_id")
				.execute();

			await db.schema
				.createIndex("idx_lucid_user_tokens_refresh_lookup")
				.on("lucid_user_tokens")
				.columns(["user_id", "token_type", "revoked_at", "expiry_date"])
				.execute();

			await db.schema
				.createTable("lucid_email_change_requests")
				.addColumn("id", adapter.getDataType("primary"), (col) =>
					adapter.primaryKeyColumnBuilder(col),
				)
				.addColumn("user_id", adapter.getDataType("integer"), (col) =>
					col.references("lucid_users.id").notNull().onDelete("cascade"),
				)
				.addColumn("old_email", adapter.getDataType("text"), (col) =>
					col.notNull(),
				)
				.addColumn("new_email", adapter.getDataType("text"), (col) =>
					col.notNull(),
				)
				.addColumn("confirm_token_id", adapter.getDataType("integer"), (col) =>
					col.references("lucid_user_tokens.id").notNull().onDelete("cascade"),
				)
				.addColumn("revert_token_id", adapter.getDataType("integer"), (col) =>
					col.references("lucid_user_tokens.id").notNull().onDelete("cascade"),
				)
				.addColumn("status", adapter.getDataType("varchar", 255), (col) =>
					col.notNull(),
				)
				.addColumn("confirmed_at", adapter.getDataType("timestamp"))
				.addColumn("cancelled_at", adapter.getDataType("timestamp"))
				.addColumn("reverted_at", adapter.getDataType("timestamp"))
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
				.addColumn("expires_at", adapter.getDataType("timestamp"), (col) =>
					col.notNull(),
				)
				.execute();

			await db.schema
				.createIndex("idx_lucid_email_change_requests_user_status")
				.on("lucid_email_change_requests")
				.columns(["user_id", "status", "expires_at"])
				.execute();

			await db.schema
				.createIndex("idx_lucid_email_change_requests_confirm_token")
				.on("lucid_email_change_requests")
				.column("confirm_token_id")
				.unique()
				.execute();

			await db.schema
				.createIndex("idx_lucid_email_change_requests_revert_token")
				.on("lucid_email_change_requests")
				.column("revert_token_id")
				.unique()
				.execute();

			await db.schema
				.createTable("lucid_user_logins")
				.addColumn("id", adapter.getDataType("primary"), (col) =>
					adapter.primaryKeyColumnBuilder(col),
				)
				.addColumn("user_id", adapter.getDataType("integer"), (col) =>
					col.references("lucid_users.id").onDelete("cascade"),
				)
				.addColumn("token_id", adapter.getDataType("integer"), (col) =>
					col.references("lucid_user_tokens.id").onDelete("set null"),
				)
				.addColumn("auth_method", adapter.getDataType("text"), (col) =>
					col.notNull(),
				)
				.addColumn("ip_address", adapter.getDataType("varchar", 255))
				.addColumn("user_agent", adapter.getDataType("text"))
				.addColumn("created_at", adapter.getDataType("timestamp"), (col) =>
					col.defaultTo(
						adapter.formatDefaultValue(
							"timestamp",
							adapter.getDefault("timestamp", "now"),
						),
					),
				)
				.execute();

			await db.schema
				.createIndex("idx_lucid_user_logins_user_id")
				.on("lucid_user_logins")
				.column("user_id")
				.execute();

			await db.schema
				.createIndex("idx_lucid_user_logins_token_id")
				.on("lucid_user_logins")
				.column("token_id")
				.execute();

			await db.schema
				.createTable("lucid_user_recovery_codes")
				.addColumn("id", adapter.getDataType("primary"), (col) =>
					adapter.primaryKeyColumnBuilder(col),
				)
				.addColumn("user_id", adapter.getDataType("integer"), (col) =>
					col.references("lucid_users.id").notNull().onDelete("cascade"),
				)
				.addColumn("code", adapter.getDataType("varchar", 255), (col) =>
					col.notNull(),
				)
				.addColumn("used_at", adapter.getDataType("timestamp"))
				.addColumn("created_at", adapter.getDataType("timestamp"), (col) =>
					col.defaultTo(
						adapter.formatDefaultValue(
							"timestamp",
							adapter.getDefault("timestamp", "now"),
						),
					),
				)
				.execute();

			await db.schema
				.createIndex("idx_lucid_user_recovery_codes_user_code")
				.on("lucid_user_recovery_codes")
				.columns(["user_id", "code"])
				.execute();

			await db.schema
				.createTable("lucid_user_passkeys")
				.addColumn("id", adapter.getDataType("primary"), (col) =>
					adapter.primaryKeyColumnBuilder(col),
				)
				.addColumn("user_id", adapter.getDataType("integer"), (col) =>
					col.references("lucid_users.id").notNull().onDelete("cascade"),
				)
				.addColumn("credential_id", adapter.getDataType("text"), (col) =>
					col.notNull().unique(),
				)
				.addColumn("public_key", adapter.getDataType("text"), (col) =>
					col.notNull(),
				)
				//* counters are unsigned 32-bit, which can outgrow a Postgres integer
				.addColumn("counter", adapter.getDataType("real"), (col) =>
					col.notNull().defaultTo(0),
				)
				.addColumn("transports", adapter.getDataType("json"))
				.addColumn("backed_up", adapter.getDataType("boolean"), (col) =>
					col
						.defaultTo(
							adapter.formatDefaultValue(
								"boolean",
								adapter.getDefault("boolean", "false"),
							),
						)
						.notNull(),
				)
				.addColumn("aaguid", adapter.getDataType("text"))
				.addColumn("name", adapter.getDataType("text"), (col) => col.notNull())
				.addColumn("last_used_at", adapter.getDataType("timestamp"))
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
				.createIndex("idx_lucid_user_passkeys_user_id")
				.on("lucid_user_passkeys")
				.column("user_id")
				.execute();

			await db.schema
				.createTable("lucid_passkey_challenges")
				.addColumn("id", adapter.getDataType("primary"), (col) =>
					adapter.primaryKeyColumnBuilder(col),
				)
				.addColumn("challenge", adapter.getDataType("text"), (col) =>
					col.notNull().unique(),
				)
				.addColumn("purpose", adapter.getDataType("varchar", 255), (col) =>
					col.notNull(),
				)
				.addColumn("user_id", adapter.getDataType("integer"), (col) =>
					col.references("lucid_users.id").onDelete("cascade"),
				)
				.addColumn("consumed_at", adapter.getDataType("timestamp"))
				.addColumn("created_at", adapter.getDataType("timestamp"), (col) =>
					col.defaultTo(
						adapter.formatDefaultValue(
							"timestamp",
							adapter.getDefault("timestamp", "now"),
						),
					),
				)
				.addColumn("expiry_date", adapter.getDataType("timestamp"), (col) =>
					col.notNull(),
				)
				.execute();

			await db.schema
				.createIndex("idx_lucid_passkey_challenges_expiry_date")
				.on("lucid_passkey_challenges")
				.column("expiry_date")
				.execute();

			await db.schema
				.createTable("lucid_password_attempts")
				.addColumn("id", adapter.getDataType("primary"), (col) =>
					adapter.primaryKeyColumnBuilder(col),
				)
				.addColumn("key", adapter.getDataType("text"), (col) =>
					col.notNull().unique(),
				)
				.addColumn("failed_attempts", adapter.getDataType("integer"), (col) =>
					col.notNull(),
				)
				.addColumn("reset_at", adapter.getDataType("timestamp"), (col) =>
					col.notNull(),
				)
				.execute();

			await db.schema
				.createIndex("idx_lucid_password_attempts_reset_at")
				.on("lucid_password_attempts")
				.column("reset_at")
				.execute();

			await db.schema
				.createTable("lucid_auth_states")
				.addColumn("id", adapter.getDataType("primary"), (col) =>
					adapter.primaryKeyColumnBuilder(col),
				)
				.addColumn("state", adapter.getDataType("text"), (col) =>
					col.notNull().unique(),
				)
				.addColumn("provider_key", adapter.getDataType("text"), (col) =>
					col.notNull(),
				)
				.addColumn("code_verifier", adapter.getDataType("text"), (col) =>
					col.notNull(),
				)
				.addColumn("nonce", adapter.getDataType("text"))
				.addColumn("redirect_path", adapter.getDataType("text"))
				.addColumn("action_type", adapter.getDataType("text"), (col) =>
					col.notNull(),
				)
				.addColumn(
					"invitation_token_id",
					adapter.getDataType("integer"),
					(col) => col.references("lucid_user_tokens.id").onDelete("cascade"),
				)
				.addColumn("invitation_token", adapter.getDataType("text"))
				.addColumn(
					"authenticated_user_id",
					adapter.getDataType("integer"),
					(col) => col.references("lucid_users.id").onDelete("set null"),
				)
				.addColumn("created_at", adapter.getDataType("timestamp"), (col) =>
					col
						.defaultTo(
							adapter.formatDefaultValue(
								"timestamp",
								adapter.getDefault("timestamp", "now"),
							),
						)
						.notNull(),
				)
				.addColumn("expiry_date", adapter.getDataType("timestamp"), (col) =>
					col.notNull(),
				)
				.addColumn("consumed_at", adapter.getDataType("timestamp"))
				.execute();

			await db.schema
				.createTable("lucid_security_audit_logs")
				.addColumn("id", adapter.getDataType("primary"), (col) =>
					adapter.primaryKeyColumnBuilder(col),
				)
				.addColumn("user_id", adapter.getDataType("integer"), (col) =>
					col.references("lucid_users.id").onDelete("set null"),
				)
				.addColumn("action", adapter.getDataType("text"), (col) =>
					col.notNull(),
				)
				.addColumn("performed_by", adapter.getDataType("integer"), (col) =>
					col.references("lucid_users.id").onDelete("set null"),
				)
				.addColumn("performed_by_roles", adapter.getDataType("json"), (col) =>
					col.notNull(),
				)
				.addColumn(
					"performed_by_super_admin",
					adapter.getDataType("boolean"),
					(col) =>
						col
							.defaultTo(
								adapter.formatDefaultValue(
									"boolean",
									adapter.getDefault("boolean", "false"),
								),
							)
							.notNull(),
				)
				.addColumn("ip_address", adapter.getDataType("varchar", 255), (col) =>
					col.notNull(),
				)
				.addColumn("previous_value", adapter.getDataType("text"), (col) =>
					col.notNull(),
				)
				.addColumn("new_value", adapter.getDataType("text"), (col) =>
					col.notNull(),
				)
				.addColumn("created_at", adapter.getDataType("timestamp"), (col) =>
					col
						.defaultTo(
							adapter.formatDefaultValue(
								"timestamp",
								adapter.getDefault("timestamp", "now"),
							),
						)
						.notNull(),
				)
				.execute();

			await db.schema
				.createIndex("idx_lucid_security_audit_logs_user_id")
				.on("lucid_security_audit_logs")
				.column("user_id")
				.execute();

			await db.schema
				.createIndex("idx_lucid_security_audit_logs_action")
				.on("lucid_security_audit_logs")
				.column("action")
				.execute();

			await db.schema
				.createIndex("idx_lucid_security_audit_logs_performed_by")
				.on("lucid_security_audit_logs")
				.column("performed_by")
				.execute();

			await db.schema
				.createIndex("idx_lucid_security_audit_logs_created_at")
				.on("lucid_security_audit_logs")
				.column("created_at")
				.execute();

			await db.schema
				.createTable("lucid_user_preferences")
				.addColumn("user_id", adapter.getDataType("integer"), (col) =>
					col.notNull().references("lucid_users.id").onDelete("cascade"),
				)
				.addColumn("preferences", adapter.getDataType("json"), (col) =>
					col.notNull(),
				)
				.addColumn("updated_at", adapter.getDataType("timestamp"), (col) =>
					col.defaultTo(
						adapter.formatDefaultValue(
							"timestamp",
							adapter.getDefault("timestamp", "now"),
						),
					),
				)
				.addPrimaryKeyConstraint("pk_lucid_user_preferences", ["user_id"])
				.execute();
		},
		async down(_db: Kysely<unknown>) {},
	};
};
export default Migration00000003;
