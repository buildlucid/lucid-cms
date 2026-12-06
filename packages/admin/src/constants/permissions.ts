import type {
	AgentPermission,
	CollectionPermission,
	CollectionPermissionAction,
	DeployPermission,
	DeployPermissionAction,
} from "@types";

/**
 * Permission keys, for use with `usePermissions` and the `permission` props.
 */
export const Permissions = {
	UsersRead: "users:read",
	UsersCreate: "users:create",
	UsersUpdate: "users:update",
	UsersDelete: "users:delete",
	RolesRead: "roles:read",
	RolesCreate: "roles:create",
	RolesUpdate: "roles:update",
	RolesDelete: "roles:delete",
	MediaRead: "media:read",
	MediaCreate: "media:create",
	MediaUpdate: "media:update",
	MediaDelete: "media:delete",
	MediaReadAll: "media:read-all",
	EmailsRead: "emails:read",
	EmailsSend: "emails:send",
	EmailsDelete: "emails:delete",
	JobsRead: "jobs:read",
	JobsRun: "jobs:run",
	JobsUpdate: "jobs:update",
	RequestsRead: "requests:read",
	AiGenerateImages: "ai:generate-images",
	AiGenerateAudio: "ai:generate-audio",
	AiGenerateAltText: "ai:generate-alt-text",
	AiTranslate: "ai:translate",
	AiManageAllRoutines: "ai:manage-all-routines",
	AiManageSharedMemories: "ai:manage-shared-memories",
	IntegrationsRead: "integrations:read",
	IntegrationsCreate: "integrations:create",
	IntegrationsUpdate: "integrations:update",
	IntegrationsDelete: "integrations:delete",
	IntegrationsRegenerate: "integrations:regenerate",
	SettingsRead: "settings:read",
	SettingsUpdate: "settings:update",
	ConnectionUpdate: "connection:update",
	CacheClear: "cache:clear",
} as const;

/** Reading roles, as core's `RoleReadRequirement`: role managers, and people who give users roles. */
export const RoleReadRequirement = {
	some: [
		Permissions.RolesRead,
		Permissions.UsersCreate,
		Permissions.UsersUpdate,
	],
} as const;

export type CorePermission = (typeof Permissions)[keyof typeof Permissions];

/** Builds a collection permission key, eg. `documents:pages:read`, as core's `getCollectionPermission` does. */
export const getCollectionPermission = <
	TAction extends CollectionPermissionAction,
>(
	collectionKey: string,
	action: TAction,
): CollectionPermission<TAction> => `documents:${collectionKey}:${action}`;

/** Builds a deploy permission key, eg. `deploys:production:run`, as core's `getDeployPermission` does. */
export const getDeployPermission = <TAction extends DeployPermissionAction>(
	deployKey: string,
	action: TAction,
): DeployPermission<TAction> => `deploys:${deployKey}:${action}`;

export type Permission =
	| CorePermission
	| CollectionPermission
	| AgentPermission
	| DeployPermission;
