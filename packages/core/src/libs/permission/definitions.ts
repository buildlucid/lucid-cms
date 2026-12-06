import { copy } from "../i18n/index.js";
import type { PermissionGroup, PermissionRequirement } from "./types.js";

export const Permissions = {
	// User permissions
	UsersRead: "users:read",
	UsersCreate: "users:create",
	UsersUpdate: "users:update",
	UsersDelete: "users:delete",

	// Role permissions
	RolesRead: "roles:read",
	RolesCreate: "roles:create",
	RolesUpdate: "roles:update",
	RolesDelete: "roles:delete",

	// Media permissions
	MediaRead: "media:read",
	MediaCreate: "media:create",
	MediaUpdate: "media:update",
	MediaDelete: "media:delete",
	MediaReadAll: "media:read-all",

	// Email permissions
	EmailsRead: "emails:read",
	EmailsDelete: "emails:delete",
	EmailsSend: "emails:send",

	// Job permissions
	JobsRead: "jobs:read",
	JobsRun: "jobs:run",
	JobsUpdate: "jobs:update",

	// Request permissions
	RequestsRead: "requests:read",

	// AI permissions
	AiGenerateImages: "ai:generate-images",
	AiGenerateAudio: "ai:generate-audio",
	AiGenerateAltText: "ai:generate-alt-text",
	AiTranslate: "ai:translate",
	AiManageAllRoutines: "ai:manage-all-routines",
	AiManageSharedMemories: "ai:manage-shared-memories",

	// Integration permissions
	IntegrationsRead: "integrations:read",
	IntegrationsCreate: "integrations:create",
	IntegrationsUpdate: "integrations:update",
	IntegrationsDelete: "integrations:delete",
	IntegrationsRegenerate: "integrations:regenerate",

	// Settings permissions
	SettingsRead: "settings:read",
	SettingsUpdate: "settings:update",
	ConnectionUpdate: "connection:update",
	CacheClear: "cache:clear",
} as const;

/** Reading roles: people who manage roles, and people who give users roles, as they pick from them. */
export const RoleReadRequirement = {
	some: [
		Permissions.RolesRead,
		Permissions.UsersCreate,
		Permissions.UsersUpdate,
	],
} as const satisfies PermissionRequirement;

export const PermissionGroups = Object.freeze({
	users: {
		key: "users",
		details: {
			label: copy("admin:core.permissions.user.permissions", {
				defaultMessage: "Users",
			}),
		},
		core: true,
		permissions: [
			{
				key: Permissions.UsersRead,
				details: {
					label: copy("admin:core.permissions.read.users", {
						defaultMessage: "Read",
					}),
				},
				core: true,
			},
			{
				key: Permissions.UsersCreate,
				details: {
					label: copy("admin:core.permissions.create.users", {
						defaultMessage: "Create",
					}),
				},
				core: true,
			},
			{
				key: Permissions.UsersUpdate,
				details: {
					label: copy("admin:core.permissions.update.users", {
						defaultMessage: "Update",
					}),
				},
				core: true,
			},
			{
				key: Permissions.UsersDelete,
				details: {
					label: copy("admin:core.permissions.delete.users", {
						defaultMessage: "Delete",
					}),
				},
				core: true,
			},
		],
	},
	roles: {
		key: "roles",
		details: {
			label: copy("admin:core.permissions.role.permissions", {
				defaultMessage: "Roles",
			}),
		},
		core: true,
		permissions: [
			{
				key: Permissions.RolesRead,
				details: {
					label: copy("admin:core.permissions.read.roles", {
						defaultMessage: "Read",
					}),
				},
				core: true,
			},
			{
				key: Permissions.RolesCreate,
				details: {
					label: copy("admin:core.permissions.create.roles", {
						defaultMessage: "Create",
					}),
				},
				core: true,
			},
			{
				key: Permissions.RolesUpdate,
				details: {
					label: copy("admin:core.permissions.update.roles", {
						defaultMessage: "Update",
					}),
				},
				core: true,
			},
			{
				key: Permissions.RolesDelete,
				details: {
					label: copy("admin:core.permissions.delete.roles", {
						defaultMessage: "Delete",
					}),
				},
				core: true,
			},
		],
	},
	media: {
		key: "media",
		details: {
			label: copy("admin:core.permissions.media.permissions", {
				defaultMessage: "Media",
			}),
		},
		core: true,
		permissions: [
			{
				key: Permissions.MediaRead,
				details: {
					label: copy("admin:core.permissions.read.media", {
						defaultMessage: "Read",
					}),
				},
				core: true,
			},
			{
				key: Permissions.MediaCreate,
				details: {
					label: copy("admin:core.permissions.create.media", {
						defaultMessage: "Create",
					}),
				},
				core: true,
			},
			{
				key: Permissions.MediaUpdate,
				details: {
					label: copy("admin:core.permissions.update.media", {
						defaultMessage: "Update",
					}),
				},
				core: true,
			},
			{
				key: Permissions.MediaDelete,
				details: {
					label: copy("admin:core.permissions.delete.media", {
						defaultMessage: "Delete",
					}),
				},
				core: true,
			},
			{
				key: Permissions.MediaReadAll,
				details: {
					label: copy("admin:core.permissions.read.all.media", {
						defaultMessage: "Read All",
					}),
					description: copy(
						"admin:core.permissions.read.all.media.description",
						{
							defaultMessage:
								"View every user's personal files, such as agent chat uploads, and files managed by the system. Combine with Delete Media to remove them.",
						},
					),
				},
				core: true,
			},
		],
	},
	ai: {
		key: "ai",
		details: {
			label: copy("admin:core.permissions.ai.permissions", {
				defaultMessage: "AI",
			}),
		},
		core: true,
		permissions: [
			{
				key: Permissions.AiGenerateImages,
				details: {
					label: copy("admin:core.permissions.image.generate", {
						defaultMessage: "Generate Images",
					}),
				},
				core: true,
			},
			{
				key: Permissions.AiGenerateAudio,
				details: {
					label: copy("admin:core.permissions.audio.generate", {
						defaultMessage: "Generate Audio",
					}),
				},
				core: true,
			},
			{
				key: Permissions.AiGenerateAltText,
				details: {
					label: copy("admin:core.permissions.alt.generate", {
						defaultMessage: "Generate Alt Text",
					}),
				},
				core: true,
			},
			{
				key: Permissions.AiTranslate,
				details: {
					label: copy("admin:core.permissions.translate", {
						defaultMessage: "Translate Documents",
					}),
					description: copy("admin:core.permissions.translate.description", {
						defaultMessage:
							"Translate documents with AI into requests, or into the open editor.",
					}),
				},
				core: true,
			},
			{
				key: Permissions.AiManageAllRoutines,
				details: {
					label: copy("admin:core.permissions.routines.manage.all", {
						defaultMessage: "Manage All Routines",
					}),
					description: copy(
						"admin:core.permissions.routines.manage.all.description",
						{
							defaultMessage:
								"See everyone's routines and pause or delete them. Their chats stay private.",
						},
					),
				},
				core: true,
			},
			{
				key: Permissions.AiManageSharedMemories,
				details: {
					label: copy("admin:core.permissions.memories.manage", {
						defaultMessage: "Manage Shared Memories",
					}),
					description: copy(
						"admin:core.permissions.memories.manage.description",
						{
							defaultMessage:
								"Add, edit and delete the memories agents follow for everyone.",
						},
					),
				},
				core: true,
			},
		],
	},
	emails: {
		key: "emails",
		details: {
			label: copy("admin:core.permissions.email.permissions", {
				defaultMessage: "Emails",
			}),
		},
		core: true,
		permissions: [
			{
				key: Permissions.EmailsRead,
				details: {
					label: copy("admin:core.permissions.read.emails", {
						defaultMessage: "Read",
					}),
				},
				core: true,
			},
			{
				key: Permissions.EmailsDelete,
				details: {
					label: copy("admin:core.permissions.delete.emails", {
						defaultMessage: "Delete",
					}),
				},
				core: true,
			},
			{
				key: Permissions.EmailsSend,
				details: {
					label: copy("admin:core.permissions.send.emails", {
						defaultMessage: "Send",
					}),
				},
				core: true,
			},
		],
	},
	jobs: {
		key: "jobs",
		details: {
			label: copy("admin:core.permissions.jobs.permissions", {
				defaultMessage: "Jobs",
			}),
		},
		core: true,
		permissions: [
			{
				key: Permissions.JobsRead,
				details: {
					label: copy("admin:core.permissions.read.jobs", {
						defaultMessage: "Read",
					}),
				},
				core: true,
			},
			{
				key: Permissions.JobsRun,
				details: {
					label: copy("admin:core.permissions.run.jobs", {
						defaultMessage: "Run",
					}),
				},
				core: true,
			},
			{
				key: Permissions.JobsUpdate,
				details: {
					label: copy("admin:core.permissions.update.jobs", {
						defaultMessage: "Update Schedules",
					}),
				},
				core: true,
			},
		],
	},
	requests: {
		key: "requests",
		details: {
			label: copy("admin:permissions.groups.requests"),
		},
		core: true,
		permissions: [
			{
				key: Permissions.RequestsRead,
				details: {
					label: copy("admin:permissions.requests.read"),
					description: copy("admin:permissions.requests.read.description"),
				},
				core: true,
			},
		],
	},
	integrations: {
		key: "integrations",
		details: {
			label: copy("admin:core.permissions.integrations.permissions", {
				defaultMessage: "Integrations",
			}),
		},
		core: true,
		permissions: [
			{
				key: Permissions.IntegrationsRead,
				details: {
					label: copy("admin:core.permissions.read.integrations", {
						defaultMessage: "Read",
					}),
				},
				core: true,
			},
			{
				key: Permissions.IntegrationsCreate,
				details: {
					label: copy("admin:core.permissions.create.integrations", {
						defaultMessage: "Create",
					}),
				},
				core: true,
			},
			{
				key: Permissions.IntegrationsUpdate,
				details: {
					label: copy("admin:core.permissions.update.integrations", {
						defaultMessage: "Update",
					}),
				},
				core: true,
			},
			{
				key: Permissions.IntegrationsDelete,
				details: {
					label: copy("admin:core.permissions.delete.integrations", {
						defaultMessage: "Delete",
					}),
				},
				core: true,
			},
			{
				key: Permissions.IntegrationsRegenerate,
				details: {
					label: copy("admin:core.permissions.regenerate.api.keys", {
						defaultMessage: "Regenerate API Keys",
					}),
				},
				core: true,
			},
		],
	},
	settings: {
		key: "settings",
		details: {
			label: copy("admin:core.permissions.setting.permissions", {
				defaultMessage: "Settings",
			}),
		},
		core: true,
		permissions: [
			{
				key: Permissions.SettingsRead,
				details: {
					label: copy("admin:core.permissions.read.settings", {
						defaultMessage: "Read",
					}),
				},
				core: true,
			},
			{
				key: Permissions.SettingsUpdate,
				details: {
					label: copy("admin:core.permissions.update.settings", {
						defaultMessage: "Update",
					}),
				},
				core: true,
			},
			{
				key: Permissions.ConnectionUpdate,
				details: {
					label: copy("admin:core.permissions.update.connection", {
						defaultMessage: "Update Connection",
					}),
				},
				core: true,
			},
			{
				key: Permissions.CacheClear,
				details: {
					label: copy("admin:core.permissions.clear.cache", {
						defaultMessage: "Clear Cache",
					}),
				},
				core: true,
			},
		],
	},
}) satisfies Record<string, PermissionGroup>;
