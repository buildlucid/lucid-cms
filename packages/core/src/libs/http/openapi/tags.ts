import type { OpenAPIV3_1 } from "openapi-types";

type Tag = OpenAPIV3_1.TagObject & {
	/** The name the docs show, as tag names stay URL friendly. */
	"x-displayName": string;
};

/** Sets the sidebar order for core tags. Other tags go in the Plugins group. Only the content API, CDN and OAuth tags are public; the rest are the admin's internal API. */
const tagGroups: Array<{ name: string; tags: Tag[] }> = [
	{
		name: "Content API",
		tags: [
			{
				name: "content-documents",
				"x-displayName": "Content Documents",
				description: "Read documents from your website or app.",
			},
			{
				name: "content-media",
				"x-displayName": "Content Media",
				description: "Read media details and resolve media URLs.",
			},
			{
				name: "content-locales",
				"x-displayName": "Content Locales",
				description: "The locales content can be written in.",
			},
			{
				name: "content-previews",
				"x-displayName": "Content Previews",
				description: "Check preview tokens for draft previews on your website.",
			},
			{
				name: "content-redirects",
				"x-displayName": "Content Redirects",
				description: "Find where a website path redirects to.",
			},
			{
				name: "content-account",
				"x-displayName": "Content Account",
				description: "The user a credential belongs to.",
			},
		],
	},
	{
		name: "Authentication",
		tags: [
			{
				name: "auth",
				"x-displayName": "Auth",
				description:
					"Log in and out with a password, magic link, passkey or auth provider, complete two-factor steps, accept invitations and refresh tokens.",
			},
			{
				name: "account",
				"x-displayName": "Account",
				description:
					"The signed-in user's own details, preferences, password, email, passkeys, two-factor authentication and profile picture.",
			},
			{
				name: "oauth",
				"x-displayName": "OAuth",
				description:
					"The OAuth server that lets external applications act for a user, with discovery metadata for the content API and MCP. Part of the public API.",
			},
			{
				name: "oauth-connections",
				"x-displayName": "OAuth Connections",
				description:
					"External applications connected with OAuth, for your account, other users and the whole CMS.",
			},
			{
				name: "integrations",
				"x-displayName": "Integrations",
				description:
					"API key integrations and registered OAuth clients that external applications use to call the content API.",
			},
		],
	},
	{
		name: "Content",
		tags: [
			{
				name: "collections",
				"x-displayName": "Collections",
				description:
					"The collections configured for this CMS, with their fields, bricks and settings.",
			},
			{
				name: "documents",
				"x-displayName": "Documents",
				description:
					"Create, edit, publish and delete documents, and manage their versions, revisions, previews, translations and workflow.",
			},
			{
				name: "requests",
				"x-displayName": "Requests",
				description:
					"Requests propose changes to documents. People can review, comment on, approve and complete them.",
			},
			{
				name: "review",
				"x-displayName": "Review",
				description: "Counts of what is waiting to be published or approved.",
			},
			{
				name: "locales",
				"x-displayName": "Locales",
				description: "The locales content can be written in.",
			},
			{
				name: "translations",
				"x-displayName": "Translations",
				description:
					"The glossary and style notes that AI translations follow.",
			},
			{
				name: "transfer",
				"x-displayName": "Transfer",
				description:
					"Export records with the media they link to, and import them into another CMS.",
			},
		],
	},
	{
		name: "Media",
		tags: [
			{
				name: "media",
				"x-displayName": "Media",
				description:
					"Upload, edit, move, restore and delete media, and clear processed images.",
			},
			{
				name: "media-folders",
				"x-displayName": "Media Folders",
				description: "Folders that organize the media library.",
			},
			{
				name: "media-share-links",
				"x-displayName": "Media Share Links",
				description:
					"Links that share a media item with people who can't log in, with an optional password and expiry.",
			},
			{
				name: "share",
				"x-displayName": "Shared Media",
				description: "The public endpoints behind media share links.",
			},
			{
				name: "cdn",
				"x-displayName": "CDN",
				description:
					"Streams media files, and resizes or converts images on request. Part of the public API.",
			},
		],
	},
	{
		name: "AI",
		tags: [
			{
				name: "agent",
				"x-displayName": "Agent",
				description:
					"Agent chats, their messages and runs, routines, memories, references and uploads. Running agents stream server-sent events.",
			},
			{
				name: "ai",
				"x-displayName": "AI",
				description:
					"Lucid AI features such as image, audio and alt text generation, with credits and usage.",
			},
		],
	},
	{
		name: "Users and Roles",
		tags: [
			{
				name: "users",
				"x-displayName": "Users",
				description:
					"Invite, update, restore and delete users, and manage their sign-in methods and login history.",
			},
			{
				name: "roles",
				"x-displayName": "Roles",
				description: "Roles and the permissions they grant.",
			},
			{
				name: "permissions",
				"x-displayName": "Permissions",
				description: "Every permission a role can grant.",
			},
		],
	},
	{
		name: "System",
		tags: [
			{
				name: "settings",
				"x-displayName": "Settings",
				description: "CMS settings and details, and clearing the KV cache.",
			},
			{
				name: "notifications",
				"x-displayName": "Notifications",
				description:
					"Your notifications inbox, notification types and email preferences.",
			},
			{
				name: "emails",
				"x-displayName": "Emails",
				description:
					"Emails the CMS has sent, with their delivery history, and resending them.",
			},
			{
				name: "jobs",
				"x-displayName": "Jobs",
				description:
					"Background jobs and job schedules, so you can monitor and run them.",
			},
			{
				name: "deploys",
				"x-displayName": "Deploys",
				description:
					"Website deploys and their runs, with the webhooks and callbacks hosts report to.",
			},
			{
				name: "diagnostics",
				"x-displayName": "Diagnostics",
				description:
					"Install, runtime and configuration details, adapter health checks, package updates and bug reports.",
			},
			{
				name: "health",
				"x-displayName": "Health",
				description: "A health check for uptime monitors and load balancers.",
			},
			{
				name: "connection",
				"x-displayName": "Lucid Connection",
				description:
					"Connect this CMS to your Lucid account, which Lucid AI and bug reports use.",
			},
			{
				name: "captcha",
				"x-displayName": "Captcha",
				description:
					"The public captcha settings browser widgets need on protected forms.",
			},
			{
				name: "i18n",
				"x-displayName": "Admin Translations",
				description: "Translations for the admin interface.",
			},
		],
	},
];

export default tagGroups;
