import type { ColumnDataType, ColumnType, Kysely, Transaction } from "kysely";
import type { Migration } from "kysely/migration";
import type { ServiceContext } from "../../utils/services/types.js";
import type { Toolkit } from "../toolkit/types.js";
import type DatabaseAdapter from "./adapter-base.js";
import type {
	LucidAgentAttributions,
	LucidAgentCompactions,
	LucidAgentConversations,
	LucidAgentDeployReferences,
	LucidAgentDocumentReferences,
	LucidAgentInputs,
	LucidAgentMediaReferences,
	LucidAgentMemories,
	LucidAgentMessages,
	LucidAgentRequestReferences,
	LucidAgentRoutinePending,
	LucidAgentRoutines,
	LucidAgentRoutineTools,
	LucidAgentRuns,
	LucidAgentUrlKeys,
	LucidAiGenerations,
	LucidAuthStates,
	LucidBricksTable,
	LucidBrickTableName,
	LucidCollectionMigrations,
	LucidCollections,
	LucidDocumentHolds,
	LucidDocumentIdentities,
	LucidDocumentReferences,
	LucidDocumentTable,
	LucidDocumentTableName,
	LucidDocumentVersionIdentities,
	LucidDocumentWorkflowAssignees,
	LucidDocumentWorkflows,
	LucidDeployOverrides,
	LucidDeployRuns,
	LucidDeployTriggers,
	LucidEmailAttachments,
	LucidEmailChangeRequests,
	LucidEmailRecipients,
	LucidEmails,
	LucidEmailTransactions,
	LucidIntegrationScopes,
	LucidIntegrations,
	LucidJobScheduleOverrides,
	LucidJobScheduler,
	LucidJobs,
	LucidLocales,
	LucidMedia,
	LucidMediaAwaitingSync,
	LucidMediaFolders,
	LucidMediaShareLinks,
	LucidMediaTranslations,
	LucidMediaUploadSessions,
	LucidNotificationPreferences,
	LucidNotificationRecipients,
	LucidNotifications,
	LucidNotificationTypeSettings,
	LucidOAuthAuthorizationCodes,
	LucidOAuthAuthorizationRequests,
	LucidOAuthClientRedirectUris,
	LucidOAuthClients,
	LucidOAuthGrantScopes,
	LucidOAuthGrants,
	LucidOAuthRefreshTokens,
	LucidOptions,
	LucidPasskeyChallenges,
	LucidPasswordAttempts,
	LucidPreviewSessions,
	LucidProcessedImages,
	LucidTranslationGlossary,
	LucidTranslationStyles,
	LucidRemoteConnections,
	LucidRequestApprovals,
	LucidRequestDocuments,
	LucidRequestEvents,
	LucidRequestReviewers,
	LucidRequests,
	LucidRequestTargets,
	LucidRolePermissions,
	LucidRoles,
	LucidSecurityAuditLogs,
	LucidUserAuthProviders,
	LucidUserLogins,
	LucidUserPasskeys,
	LucidUserPreferences,
	LucidUserRecoveryCodes,
	LucidUserRoles,
	LucidUsers,
	LucidUserTokens,
	LucidVersionTable,
	LucidVersionTableName,
} from "./tables/index.js";

export type TimestampMutable = ColumnType<
	string | Date | null,
	string | undefined,
	string | null
>;

export type TimestampImmutable = ColumnType<
	string | Date,
	string | undefined,
	never
>;

export type TimestampRequired = ColumnType<string | Date, string, string>;

/** A not-null timestamp the database defaults on insert. */
export type TimestampDefaulted = ColumnType<
	string | Date,
	string | undefined,
	string
>;

export type BooleanInt = 0 | 1 | boolean;

export type KyselyDB = Kysely<LucidDB> | Transaction<LucidDB>;

export type DatabaseConnection = {
	/** Live Kysely client owned by one runtime or invocation scope. */
	client: Kysely<LucidDB>;
	/** Optional driver-native resource used by adapter-specific maintenance tasks. */
	native?: unknown;
	/** Releases every resource owned by this connection. */
	destroy: () => Promise<void>;
};

export type MigrationFn = (adapter: DatabaseAdapter) => Migration;

/** A project-owned database migration. Use the supplied context for database access. */
export type ExternalMigration = {
	/** Apply the migration. Throw on failure. */
	up: (args: { context: ServiceContext; toolkit: Toolkit }) => Promise<void>;
	/** Reverse the migration when rollback is supported. */
	down?: (args: { context: ServiceContext; toolkit: Toolkit }) => Promise<void>;
};

/** A migration with a unique name beginning with a 13-digit timestamp. */
export type MigrationDefinition = {
	name: string;
	migration: ExternalMigration;
};

export type DatabaseMigrationStatus = {
	registered: string[];
	/** Executed migration names, oldest first. */
	executed: string[];
	pendingCore: string[];
	pendingExternal: string[];
	/** Executed Lucid migrations that are no longer registered, which means a broken install. */
	missing: string[];
	/** Executed plugin or project migrations that are no longer registered, eg. after removing a plugin. They stay executed. */
	retired: string[];
};

export type Select<T> = {
	[P in keyof T]: T[P] extends { __select__: infer S } ? S : T[P];
};

export type Insert<T> = {
	[P in keyof T]: T[P] extends { __insert__: infer S } ? S : T[P];
};

export type Update<T> = {
	[P in keyof T]: T[P] extends { __update__: infer S } ? S : T[P];
};

export type DefaultValueType<T> = T extends object
	? keyof T extends never
		? T
		: { [K in keyof T]: T[K] }
	: T;

export type OnDelete = "cascade" | "set null" | "restrict" | "no action";
export type OnUpdate = "cascade" | "set null" | "no action" | "restrict";

export type DatabaseLimits = {
	/** Maximum bound parameters in one SQL statement. */
	readonly maxQueryParameters: number;
};

export type DatabaseConfig = {
	/**
	 * Maximum allowed table-name length in bytes for this database.
	 * - `null` means no explicit limit is enforced.
	 */
	tableNameByteLimit: number | null;
	support: {
		/**
		 * Whether the database supports the ALTER COLUMN statement.
		 */
		alterColumn: boolean;
		/**
		 * Lucid runs its work in transactions and relies on rollback, so every database adapter must support them.
		 */
		transaction: true;
		/** Whether SELECT FOR SHARE can protect referenced rows until transaction commit. */
		sharedRowLocks: boolean;
		/**
		 * Whether multiple columns can be altered in a single ALTER TABLE statement.
		 * Some databases require separate statements for each column modification.
		 */
		multipleAlterTables: boolean;
		/**
		 * Set to true if the database supports boolean column data types.
		 * If you're database doesnt, booleans are stored as integers as either 1 or 0.
		 */
		boolean: boolean;
		/**
		 * Determines if a primary key colum needs auto increment.
		 */
		autoIncrement: boolean;
	};
	/**
	 * Maps column data types to their database-specific implementations.
	 * Each adapter maps these standard types to what their database supports:
	 *
	 * Examples:
	 * - 'primary' maps to 'serial' in PostgreSQL, 'integer' in SQLite (with autoincrement)
	 * - 'bigint' maps to 'bigint' in PostgreSQL, 'integer' in SQLite, for values such as byte sizes
	 * - 'real' maps to 'double precision' in PostgreSQL, 'real' in SQLite
	 * - 'boolean' maps to 'boolean' in PostgreSQL, 'integer' in SQLite
	 * - 'json' maps to 'jsonb' in PostgreSQL, 'json' in SQLite
	 */
	dataTypes: {
		primary: ColumnDataType;
		integer: ColumnDataType;
		/** A 64-bit integer. Adapters read it back as a number. */
		bigint: ColumnDataType;
		real: ColumnDataType;
		boolean: ColumnDataType;
		json: ColumnDataType;
		text: ColumnDataType;
		timestamp: ColumnDataType;
		char: ((length: number) => ColumnDataType) | ColumnDataType;
		varchar: ((length?: number) => ColumnDataType) | ColumnDataType;
	};
	/**
	 * Maps column default values to their database-specific implementations.
	 * Each adapter maps these values to what their database supports:
	 *
	 * Examples:
	 * - 'timestamp.now' maps to 'NOW()' in PostgreSQL and an ISO `strftime()` in SQLite
	 * - 'boolean.true' maps to 'true' in PostgreSQL and '1' in SQLite
	 *
	 * Remember that the values used here should reflect the column dataTypes as well as database support.
	 */
	defaults: {
		timestamp: {
			now: string;
		};
		boolean: {
			true: true | 1;
			false: false | 0;
		};
	};
	/** The adapter's native case-insensitive SQL pattern operator. */
	caseInsensitiveLikeOperator: "like" | "ilike";
};

export interface InferredColumn {
	name: string;
	type: ColumnDataType;
	nullable: boolean;
	default: unknown | null;
	unique?: boolean;
	primary?: boolean;
	foreignKey?: {
		table: string;
		column: string;
		onDelete?: OnDelete;
		onUpdate?: OnUpdate;
	};
}
export interface InferredIndex {
	name: string;
	columns: string[];
	unique?: boolean;
}

/** A table-level foreign key whose columns reference the target in matching order. */
export interface InferredForeignKey {
	columns: string[];
	table: string;
	references: string[];
	onDelete?: OnDelete;
	onUpdate?: OnUpdate;
}

export interface InferredTable {
	name: string;
	columns: InferredColumn[];
	indexes?: InferredIndex[];
	foreignKeys?: InferredForeignKey[];
}

// ------------------------------------------------------------------------------
// Database
type DynamicCollectionTables = {
	[
		Table in
			| LucidDocumentTableName
			| LucidVersionTableName
			| LucidBrickTableName
	]: Table extends LucidVersionTableName
		? LucidVersionTable
		: Table extends LucidBrickTableName
			? LucidBricksTable
			: LucidDocumentTable;
};

export interface LucidDB extends DynamicCollectionTables {
	lucid_requests: LucidRequests;
	lucid_request_documents: LucidRequestDocuments;
	lucid_request_targets: LucidRequestTargets;
	lucid_request_reviewers: LucidRequestReviewers;
	lucid_request_approvals: LucidRequestApprovals;
	lucid_request_events: LucidRequestEvents;
	lucid_locales: LucidLocales;
	lucid_options: LucidOptions;
	lucid_users: LucidUsers;
	lucid_roles: LucidRoles;
	lucid_role_permissions: LucidRolePermissions;
	lucid_user_roles: LucidUserRoles;
	lucid_user_tokens: LucidUserTokens;
	lucid_email_change_requests: LucidEmailChangeRequests;
	lucid_user_logins: LucidUserLogins;
	lucid_user_preferences: LucidUserPreferences;
	lucid_user_recovery_codes: LucidUserRecoveryCodes;
	lucid_user_passkeys: LucidUserPasskeys;
	lucid_passkey_challenges: LucidPasskeyChallenges;
	lucid_password_attempts: LucidPasswordAttempts;
	lucid_user_auth_providers: LucidUserAuthProviders;
	lucid_security_audit_logs: LucidSecurityAuditLogs;
	lucid_emails: LucidEmails;
	lucid_email_attachments: LucidEmailAttachments;
	lucid_email_recipients: LucidEmailRecipients;
	lucid_email_transactions: LucidEmailTransactions;
	lucid_document_references: LucidDocumentReferences;
	lucid_document_version_identities: LucidDocumentVersionIdentities;
	lucid_document_identities: LucidDocumentIdentities;
	lucid_document_holds: LucidDocumentHolds;
	lucid_document_workflows: LucidDocumentWorkflows;
	lucid_document_workflow_assignees: LucidDocumentWorkflowAssignees;
	lucid_preview_sessions: LucidPreviewSessions;
	lucid_remote_connections: LucidRemoteConnections;
	lucid_media_folders: LucidMediaFolders;
	lucid_media: LucidMedia;
	lucid_media_translations: LucidMediaTranslations;
	lucid_notifications: LucidNotifications;
	lucid_notification_recipients: LucidNotificationRecipients;
	lucid_notification_type_settings: LucidNotificationTypeSettings;
	lucid_notification_preferences: LucidNotificationPreferences;
	lucid_translation_glossary: LucidTranslationGlossary;
	lucid_translation_styles: LucidTranslationStyles;
	lucid_media_awaiting_sync: LucidMediaAwaitingSync;
	lucid_media_upload_sessions: LucidMediaUploadSessions;
	lucid_media_share_links: LucidMediaShareLinks;
	lucid_processed_images: LucidProcessedImages;
	lucid_integrations: LucidIntegrations;
	lucid_integration_scopes: LucidIntegrationScopes;
	lucid_oauth_clients: LucidOAuthClients;
	lucid_oauth_client_redirect_uris: LucidOAuthClientRedirectUris;
	lucid_oauth_authorization_requests: LucidOAuthAuthorizationRequests;
	lucid_oauth_grants: LucidOAuthGrants;
	lucid_oauth_grant_scopes: LucidOAuthGrantScopes;
	lucid_oauth_authorization_codes: LucidOAuthAuthorizationCodes;
	lucid_oauth_refresh_tokens: LucidOAuthRefreshTokens;
	lucid_collections: LucidCollections;
	lucid_collection_migrations: LucidCollectionMigrations;
	lucid_jobs: LucidJobs;
	lucid_job_scheduler: LucidJobScheduler;
	lucid_job_schedule_overrides: LucidJobScheduleOverrides;
	lucid_deploy_triggers: LucidDeployTriggers;
	lucid_deploy_runs: LucidDeployRuns;
	lucid_deploy_overrides: LucidDeployOverrides;
	lucid_ai_generations: LucidAiGenerations;
	lucid_agent_media_references: LucidAgentMediaReferences;
	lucid_agent_document_references: LucidAgentDocumentReferences;
	lucid_agent_request_references: LucidAgentRequestReferences;
	lucid_agent_deploy_references: LucidAgentDeployReferences;
	lucid_agent_conversations: LucidAgentConversations;
	lucid_agent_compactions: LucidAgentCompactions;
	lucid_agent_inputs: LucidAgentInputs;
	lucid_agent_memories: LucidAgentMemories;
	lucid_agent_messages: LucidAgentMessages;
	lucid_agent_routines: LucidAgentRoutines;
	lucid_agent_routine_pending: LucidAgentRoutinePending;
	lucid_agent_routine_tools: LucidAgentRoutineTools;
	lucid_agent_runs: LucidAgentRuns;
	lucid_agent_attributions: LucidAgentAttributions;
	lucid_agent_url_keys: LucidAgentUrlKeys;
	lucid_auth_states: LucidAuthStates;
}
