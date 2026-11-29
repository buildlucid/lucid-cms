import { agentAttributionsTable } from "./agent-attributions.js";
import { agentCompactionsTable } from "./agent-compactions.js";
import { agentConversationsTable } from "./agent-conversations.js";
import { agentDeployReferencesTable } from "./agent-deploy-references.js";
import { agentDocumentReferencesTable } from "./agent-document-references.js";
import { agentInputsTable } from "./agent-inputs.js";
import { agentMediaReferencesTable } from "./agent-media-references.js";
import { agentMemoriesTable } from "./agent-memories.js";
import { agentMessagesTable } from "./agent-messages.js";
import { agentRequestReferencesTable } from "./agent-request-references.js";
import { agentRoutinePendingTable } from "./agent-routine-pending.js";
import { agentRoutineToolsTable } from "./agent-routine-tools.js";
import { agentRoutinesTable } from "./agent-routines.js";
import { agentRunsTable } from "./agent-runs.js";
import { agentUrlKeysTable } from "./agent-url-keys.js";
import { aiGenerationsTable } from "./ai-generations.js";
import { authStatesTable } from "./auth-states.js";
import { collectionMigrationsTable } from "./collection-migrations.js";
import { collectionsTable } from "./collections.js";
import { deployOverridesTable } from "./deploy-overrides.js";
import { deployRunsTable } from "./deploy-runs.js";
import { deployTriggersTable } from "./deploy-triggers.js";
import { documentBricksTable } from "./document-bricks.js";
import { documentHoldsTable } from "./document-holds.js";
import { documentIdentitiesTable } from "./document-identities.js";
import { documentReferencesTable } from "./document-references.js";
import { documentVersionIdentitiesTable } from "./document-version-identities.js";
import { documentVersionsTable } from "./document-versions.js";
import { documentWorkflowAssigneesTable } from "./document-workflow-assignees.js";
import { documentWorkflowsTable } from "./document-workflows.js";
import { documentsTable } from "./documents.js";
import { emailAttachmentsTable } from "./email-attachments.js";
import { emailChangeRequestsTable } from "./email-change-requests.js";
import { emailRecipientsTable } from "./email-recipients.js";
import { emailTransactionsTable } from "./email-transactions.js";
import { emailsTable } from "./emails.js";
import { integrationScopesTable } from "./integration-scopes.js";
import { integrationsTable } from "./integrations.js";
import { jobScheduleOverridesTable } from "./job-schedule-overrides.js";
import { jobSchedulerTable } from "./job-scheduler.js";
import { jobsTable } from "./jobs.js";
import { localesTable } from "./locales.js";
import { lucidRemoteConnectionsTable } from "./lucid-remote-connections.js";
import { mediaAwaitingSyncTable } from "./media-awaiting-sync.js";
import { mediaFoldersTable } from "./media-folders.js";
import { mediaShareLinksTable } from "./media-share-links.js";
import { mediaTranslationsTable } from "./media-translations.js";
import { mediaUploadSessionsTable } from "./media-upload-sessions.js";
import { mediaTable } from "./media.js";
import { notificationPreferencesTable } from "./notification-preferences.js";
import { notificationRecipientsTable } from "./notification-recipients.js";
import { notificationTypeSettingsTable } from "./notification-type-settings.js";
import { notificationsTable } from "./notifications.js";
import { oauthAuthorizationCodesTable } from "./oauth-authorization-codes.js";
import { oauthAuthorizationRequestsTable } from "./oauth-authorization-requests.js";
import { oauthClientRedirectUrisTable } from "./oauth-client-redirect-uris.js";
import { oauthClientsTable } from "./oauth-clients.js";
import { oauthGrantScopesTable } from "./oauth-grant-scopes.js";
import { oauthGrantsTable } from "./oauth-grants.js";
import { oauthRefreshTokensTable } from "./oauth-refresh-tokens.js";
import { optionsTable } from "./options.js";
import { passkeyChallengesTable } from "./passkey-challenges.js";
import { passwordAttemptsTable } from "./password-attempts.js";
import { previewSessionsTable } from "./preview-sessions.js";
import { processedImagesTable } from "./processed-images.js";
import { requestApprovalsTable } from "./request-approvals.js";
import { requestDocumentsTable } from "./request-documents.js";
import { requestEventsTable } from "./request-events.js";
import { requestReviewersTable } from "./request-reviewers.js";
import { requestTargetsTable } from "./request-targets.js";
import { requestsTable } from "./requests.js";
import { rolePermissionsTable } from "./role-permissions.js";
import { rolesTable } from "./roles.js";
import { securityAuditLogsTable } from "./security-audit-logs.js";
import { translationGlossaryTable } from "./translation-glossary.js";
import { translationStylesTable } from "./translation-styles.js";
import { userAuthProvidersTable } from "./user-auth-providers.js";
import { userLoginsTable } from "./user-logins.js";
import { userPasskeysTable } from "./user-passkeys.js";
import { userPreferencesTable } from "./user-preferences.js";
import { userRecoveryCodesTable } from "./user-recovery-codes.js";
import { userRolesTable } from "./user-roles.js";
import { userTokensTable } from "./user-tokens.js";
import { usersTable } from "./users.js";

export * from "./agent-attributions.js";
export * from "./agent-compactions.js";
export * from "./agent-conversations.js";
export * from "./agent-deploy-references.js";
export * from "./agent-document-references.js";
export * from "./agent-inputs.js";
export * from "./agent-media-references.js";
export * from "./agent-memories.js";
export * from "./agent-messages.js";
export * from "./agent-request-references.js";
export * from "./agent-routine-pending.js";
export * from "./agent-routine-tools.js";
export * from "./agent-routines.js";
export * from "./agent-runs.js";
export * from "./agent-url-keys.js";
export * from "./ai-generations.js";
export * from "./auth-states.js";
export * from "./collection-migrations.js";
export * from "./collections.js";
export * from "./document-bricks.js";
export * from "./document-holds.js";
export * from "./document-identities.js";
export * from "./document-references.js";
export * from "./document-table-name.js";
export * from "./document-version-identities.js";
export * from "./document-versions.js";
export * from "./document-workflow-assignees.js";
export * from "./document-workflows.js";
export * from "./documents.js";
export * from "./deploy-overrides.js";
export * from "./deploy-runs.js";
export * from "./deploy-triggers.js";
export * from "./email-attachments.js";
export * from "./email-change-requests.js";
export * from "./email-recipients.js";
export * from "./email-transactions.js";
export * from "./emails.js";
export * from "./integration-scopes.js";
export * from "./integrations.js";
export * from "./job-schedule-overrides.js";
export * from "./job-scheduler.js";
export * from "./jobs.js";
export * from "./locales.js";
export * from "./lucid-remote-connections.js";
export * from "./media.js";
export * from "./media-awaiting-sync.js";
export * from "./media-folders.js";
export * from "./media-share-links.js";
export * from "./media-translations.js";
export * from "./media-upload-sessions.js";
export * from "./notification-preferences.js";
export * from "./notification-recipients.js";
export * from "./notification-type-settings.js";
export * from "./notifications.js";
export * from "./oauth-authorization-codes.js";
export * from "./oauth-authorization-requests.js";
export * from "./oauth-client-redirect-uris.js";
export * from "./oauth-clients.js";
export * from "./oauth-grant-scopes.js";
export * from "./oauth-grants.js";
export * from "./oauth-refresh-tokens.js";
export * from "./options.js";
export * from "./passkey-challenges.js";
export * from "./password-attempts.js";
export * from "./preview-sessions.js";
export * from "./processed-images.js";
export * from "./request-approvals.js";
export * from "./request-documents.js";
export * from "./request-events.js";
export * from "./request-reviewers.js";
export * from "./request-targets.js";
export * from "./requests.js";
export * from "./role-permissions.js";
export * from "./roles.js";
export * from "./security-audit-logs.js";
export * from "./translation-glossary.js";
export * from "./translation-styles.js";
export * from "./user-auth-providers.js";
export * from "./user-logins.js";
export * from "./user-passkeys.js";
export * from "./user-preferences.js";
export * from "./user-recovery-codes.js";
export * from "./user-roles.js";
export * from "./user-tokens.js";
export * from "./users.js";

export const coreTableDefinitions = [
	aiGenerationsTable,
	agentMediaReferencesTable,
	agentDocumentReferencesTable,
	agentRequestReferencesTable,
	agentDeployReferencesTable,
	agentAttributionsTable,
	agentCompactionsTable,
	agentInputsTable,
	agentConversationsTable,
	agentMemoriesTable,
	agentMessagesTable,
	agentRoutinesTable,
	agentRoutinePendingTable,
	agentRoutineToolsTable,
	agentRunsTable,
	agentUrlKeysTable,
	authStatesTable,
	collectionMigrationsTable,
	collectionsTable,
	documentBricksTable,
	documentHoldsTable,
	documentIdentitiesTable,
	requestApprovalsTable,
	requestDocumentsTable,
	requestEventsTable,
	requestReviewersTable,
	requestTargetsTable,
	requestsTable,
	documentVersionsTable,
	documentVersionIdentitiesTable,
	documentWorkflowAssigneesTable,
	documentWorkflowsTable,
	documentsTable,
	emailAttachmentsTable,
	emailChangeRequestsTable,
	emailRecipientsTable,
	emailTransactionsTable,
	emailsTable,
	integrationScopesTable,
	integrationsTable,
	jobSchedulerTable,
	jobScheduleOverridesTable,
	deployTriggersTable,
	deployRunsTable,
	deployOverridesTable,
	localesTable,
	lucidRemoteConnectionsTable,
	mediaTable,
	notificationsTable,
	notificationRecipientsTable,
	notificationTypeSettingsTable,
	notificationPreferencesTable,
	mediaAwaitingSyncTable,
	mediaFoldersTable,
	mediaShareLinksTable,
	mediaTranslationsTable,
	mediaUploadSessionsTable,
	oauthAuthorizationCodesTable,
	oauthAuthorizationRequestsTable,
	oauthClientRedirectUrisTable,
	oauthClientsTable,
	oauthGrantScopesTable,
	oauthGrantsTable,
	oauthRefreshTokensTable,
	optionsTable,
	passkeyChallengesTable,
	passwordAttemptsTable,
	previewSessionsTable,
	processedImagesTable,
	jobsTable,
	rolePermissionsTable,
	rolesTable,
	securityAuditLogsTable,
	translationGlossaryTable,
	translationStylesTable,
	userAuthProvidersTable,
	userLoginsTable,
	userPasskeysTable,
	userPreferencesTable,
	userRecoveryCodesTable,
	userRolesTable,
	userTokensTable,
	usersTable,
	documentReferencesTable,
] as const;
