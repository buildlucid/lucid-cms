import type { AdminConfig } from "@lucidcms/admin/types";
import type { AgentDefinition } from "../libs/agent/types.js";
import type { AuthProvider } from "../libs/auth-providers/types.js";
import type { CaptchaConfig } from "../libs/captcha/types.js";
import type { CdnConfig } from "../libs/cdn/types.js";
import type CollectionDefinition from "../libs/collection/definitions/collection/index.js";
import type DatabaseAdapter from "../libs/db/adapter-base.js";
import type { TableDefinition } from "../libs/db/client/table/definition.js";
import type { MigrationDefinition } from "../libs/db/types.js";
import type { DeployDefinition } from "../libs/deploys/types.js";
import type {
	EmailAdapter,
	EmailAdapterInstance,
} from "../libs/email/types.js";
import type { AllHooks } from "../libs/hooks/types.js";
import type {
	HttpExtension,
	LucidCustomRouteDefinition,
} from "../libs/http/types.js";
import type {
	InterfaceDirection,
	LocaleDirection,
} from "../libs/i18n/types.js";
import type { AnyJobDefinition } from "../libs/jobs/types.js";
import type { KvAdapter, KvAdapterInstance } from "../libs/kv/types.js";
import type { LogLevel, LogTransport } from "../libs/logger/types.js";
import type {
	MediaDeliveryAdapter,
	MediaDeliveryAdapterInstance,
} from "../libs/media-delivery/types.js";
import type { MediaStorageAdapterConfig } from "../libs/media-storage/types.js";
import type { AnyNotificationDefinition } from "../libs/notifications/types.js";
import type { AccessGroup } from "../libs/permission/access-config.js";
import type { LucidPluginDefinition } from "../libs/plugins/types.js";
import type {
	QueueAdapter,
	QueueAdapterInstance,
} from "../libs/queue/types.js";
import type { RedirectResolver } from "../libs/redirects/types.js";
import type {
	ResourceDirectories,
	ResourceSources,
} from "../libs/resources/types.js";
import type { SeedDefinition } from "../libs/seed/types.js";
import type { SkillDefinition } from "../libs/skills/types.js";
import type { StandardSchemaV1 } from "../libs/standard-schema/types.js";
import type {
	McpToolDefinition,
	McpToolListItem,
} from "../libs/tools/types.js";
import type { TransferDefinition } from "../libs/transfer/types.js";
import type {
	AgentMemoryScope,
	AiModelSelection,
	MediaGenerationType,
	MediaType,
} from "./response.js";

/** Content languages available to editors. Omit localization to keep content unassigned. */
export type LocalizationConfig = {
	/**
	 * A list of locales you want to write content in.
	 */
	locales: {
		/**
		 * The label of the locale. Eg. `English`, `French`, `German` etc.
		 */
		label: string;
		/**
		 * The locale's language tag. Eg. `en`, `en-GB`, `pt-BR` etc.
		 */
		code: string;
		/**
		 * The text direction for content written in this locale.
		 */
		direction?: LocaleDirection;
	}[];
	/**
	 * The default language for content, or null when no locales are configured.
	 */
	defaultLocale: string | null;
};

/** Languages offered for the admin interface and server messages. Defaults to English. */
export type TranslationsConfig = {
	/**
	 * A list of locales supported by the Lucid CMS interface.
	 */
	locales: {
		/**
		 * The label of the locale. Eg. `English`, `French`, `German` etc.
		 */
		label: string;
		/**
		 * The locale's language tag. Eg. `en`, `en-GB`, `pt-BR` etc.
		 */
		code: string;
		/**
		 * The text direction for the locale.
		 */
		direction?: InterfaceDirection;
	}[];
	/**
	 * The default CMS interface locale code. Eg. `en`.
	 */
	defaultLocale: string;
};

/** Content Security Policy directives. Use CSP source expressions such as `"'self'"` or an HTTPS origin. */
export type SecurityContentSecurityPolicy = {
	/** Fallback sources for directives without their own source list. */
	defaultSrc?: string[];
	/** Allowed document base URLs. */
	baseUri?: string[];
	/** Allowed child browsing contexts. */
	childSrc?: string[];
	/** Allowed fetch, WebSocket and other connection destinations. */
	connectSrc?: string[];
	/** Allowed font sources. */
	fontSrc?: string[];
	/** Allowed form submission destinations. */
	formAction?: string[];
	/** Origins allowed to embed the app. */
	frameAncestors?: string[];
	/** Allowed iframe sources. */
	frameSrc?: string[];
	/** Allowed image sources. */
	imgSrc?: string[];
	/** Allowed web app manifest sources. */
	manifestSrc?: string[];
	/** Allowed audio and video sources. */
	mediaSrc?: string[];
	/** Allowed embedded object sources. */
	objectSrc?: string[];
	/** Sandbox restrictions to enable. */
	sandbox?: string[];
	/** Allowed script sources. */
	scriptSrc?: string[];
	/** Allowed inline script attributes. */
	scriptSrcAttr?: string[];
	/** Allowed script element sources. */
	scriptSrcElem?: string[];
	/** Allowed style sources. */
	styleSrc?: string[];
	/** Allowed inline style attributes. */
	styleSrcAttr?: string[];
	/** Allowed stylesheet element sources. */
	styleSrcElem?: string[];
	/** Use an empty array to request HTTPS upgrades for insecure resources. */
	upgradeInsecureRequests?: string[];
	/** Allowed worker sources. */
	workerSrc?: string[];
	/** Trusted Types enforcement targets. */
	requireTrustedTypesFor?: string[];
	/** Allowed Trusted Types policy names. */
	trustedTypes?: string[];
};

/** How Lucid finds a visitor's address behind a reverse proxy or load balancer. */
export type HttpProxyConfig =
	| {
			/**
			 * The number of proxies in front of Lucid. Each one adds the address it received the request
			 * from to the end of `X-Forwarded-For`, so Lucid reads that many entries from the right.
			 */
			hops: number;
	  }
	| {
			/** A header your platform always sets to the visitor's address, such as `fly-client-ip`. */
			header: string;
	  };

/** Proxy trust, cross-origin access and response headers for the HTTP app. */
export type HttpSecurityConfig = {
	/**
	 * How to find each visitor's address behind a proxy, for rate limits and login records. Leave it
	 * unset when visitors connect to Lucid directly, as forwarding headers are then ignored.
	 */
	proxy?: HttpProxyConfig;
	/**
	 * The CORS configuration.
	 */
	cors?: {
		/**
		 * Extra browser origins allowed besides the CMS's own, such as `https://example.com`.
		 */
		origins?: string[];
		/**
		 * Allowed headers.
		 */
		allowHeaders?: string[];
	};
	/**
	 * Response security headers. Use true for the standard header value, false to omit it, or a string for an explicit value.
	 */
	headers?: {
		/**
		 * Content-Security-Policy directives.
		 */
		contentSecurityPolicy?: SecurityContentSecurityPolicy;
		/** HTTPS transport policy. */
		strictTransportSecurity?: boolean | string;
		/** Embedding policy. */
		xFrameOptions?: boolean | string;
		/** Referrer information sent to other origins. */
		referrerPolicy?: boolean | string;
		/** Who may load this app's resources. Public media always allows every origin, as websites embed it. */
		crossOriginResourcePolicy?: boolean | string;
		/** Cross-origin browsing context isolation. */
		crossOriginOpenerPolicy?: boolean | string;
		/** Requirements for cross-origin embedded resources. */
		crossOriginEmbedderPolicy?: boolean | string;
	};
};

/** Routes, app extensions and HTTP security settings. */
export type HttpConfig = {
	/**
	 * HTTP transport and response security settings.
	 */
	security?: HttpSecurityConfig;
	/**
	 * OpenAPI documentation settings.
	 */
	docs?: {
		/**
		 * Serve the OpenAPI documentation site. Defaults to false.
		 */
		enabled?: boolean;
	};
	/**
	 * Adds a `Server-Timing` header to every response, with how many database queries the request
	 * ran and how long they took. Browser dev tools show it with the request's timing. Defaults to false.
	 */
	serverTiming?: boolean;
	/**
	 * Custom HTTP routes to register after Lucid's core routes.
	 */
	routes?: LucidCustomRouteDefinition[];
	/**
	 * Low-level HTTP app extensions.
	 */
	extensions?: HttpExtension[];
};

/**
 * Model choices from the connected Lucid service.
 * @remarks Media generation selects defaults by model family ID; agents use `AiModelSelection`, including optional reasoning effort.
 */
export type AiModelConfig<
	Default extends string | AiModelSelection = string | AiModelSelection,
> = {
	/**
	 * Model used unless overridden, falling back to configured availability, Lucid's default or the
	 * first offered model.
	 */
	default?: Default;
	/**
	 * Allowed model families, such as `openai/gpt-image`, defaulting to the full catalog when
	 * omitted or none remain available.
	 */
	available?: readonly string[];
};

/** Generation settings for one media type, with booleans as shorthand for `{ enabled }`. */
export type MediaGenerationTypeConfig =
	| boolean
	| {
			/** Defaults to true. */
			enabled?: boolean;
			models?: AiModelConfig<string>;
	  };

/** Generation settings for each media type, with booleans enabling or disabling all types. */
export type MediaGenerationConfig =
	| boolean
	| {
			/** Image generation and editing. Defaults to true. */
			image?: MediaGenerationTypeConfig;
			/** Text to speech. Defaults to true. */
			audio?: MediaGenerationTypeConfig;
	  };

/** Metadata to keep or remove from admin uploads. */
export type MediaMetadataConfig = {
	/** GPS coordinates and place names. Defaults to `"remove"`. */
	location?: "keep" | "remove";
	/** Camera and lens serial numbers and owner name. Maker notes are excluded. Defaults to `"remove"`. */
	serialNumbers?: "keep" | "remove";
	/** When a photo or video was taken and last edited, with time zones. Defaults to `"keep"`. */
	dateTaken?: "keep" | "remove";
	/** Tagged names and keywords that repeat them. Defaults to `"remove"`. */
	people?: "keep" | "remove";
};

/** Settings for one memory scope, with booleans as shorthand for `{ enabled }`. */
export type AgentMemoryScopeConfig =
	| boolean
	| {
			/** Defaults to true. */
			enabled?: boolean;
			/** Maximum memories per scope, capped at 100 to bound agent context. */
			limit?: number;
	  };

/** Site context keyed so config and plugins can manage their entries independently. */
export type AiContextEntry = {
	/** Unique key, such as `brand` or a plugin key. */
	key: string;
	/** Plain text or Markdown written for the model. */
	content: string;
};

/**
 * What a deployment serves. `primary` serves everything. `content` serves only the content API,
 * `/cdn`, health checks and your own routes, without the admin, sign-in or jobs, for a public
 * instance that shares its database with a private `primary` one.
 */
export type LucidRole = "primary" | "content";

/** Separate secrets for encryption and signing. Keep these stable between deployments. */
export type SecretConfig = {
	/**
	 * Used to encrypt user secrets and API keys. Must be `64 characters` long.
	 */
	encryption: string;
	/**
	 * Signs media upload and download URLs, passed to storage adapters as `signingKey`. Must be
	 * `64 characters` long.
	 */
	signing: string;
	/**
	 * Used to sign the access token JWT. Must be `64 characters` long.
	 */
	accessToken: string;
	/**
	 * Used to sign the refresh token JWT. Must be `64 characters` long.
	 */
	refreshToken: string;
};

/**
 * Project settings returned by `defineConfig`'s `config` callback. Omitted options use Lucid or plugin
 * defaults.
 */
export interface LucidConfig {
	/** Custom permission and integration scope groups. */
	access?: AccessGroup[];
	/**
	 * Resource directories relative to lucid.config. Defaults to ./database/migrations,
	 * ./database/seeds, ./translations, ./emails and ./public. Set false to disable one.
	 */
	directories?: ResourceDirectories;
	/**
	 * Additional resource files, directories, package exports or file URLs. These remain enabled when
	 * a project directory is disabled.
	 */
	sources?: ResourceSources;
	/**
	 * Describes custom tables that already exist in the database, allowing
	 * `context.db` to format and validate their queries. This does not create or
	 * migrate the tables.
	 */
	tables?: readonly TableDefinition[];
	/**
	 * How records outside collections, eg. in custom tables, are exported and imported, created
	 * with `defineTransfer`. Documents and media are covered already. Plugins add theirs in `configure`.
	 */
	transfers?: readonly TransferDefinition[];
	/**
	 * KV storage settings.
	 */
	kv?: {
		/**
		 * The KV adapter to use. If not provided, Lucid will use the passthrough KV adapter.
		 */
		adapter?: KvAdapter | KvAdapterInstance | Promise<KvAdapterInstance>;
	};
	/**
	 * HTTP transport configuration.
	 */
	http?: HttpConfig;
	/**
	 * The CMS's public URL, such as `https://cms.example.com`. Emailed links, passkeys and OAuth use it.
	 */
	url: string;
	/**
	 * The URL of the website that renders your content, such as `https://example.com`, or a path such as `/` on the CMS's domain.
	 * For a domain per language, give a URL per content locale. The default locale needs one, and locales without one use it.
	 */
	siteUrl?: string | Record<string, string>;
	/**
	 * What this deployment serves, defaulting to `primary`. Set it for builds as well as at runtime,
	 * as it decides whether the admin is built.
	 */
	role?: LucidRole;
	/**
	 * A single `64 character` root secret, or separate `64 character` secrets
	 * to encrypt and sign data.
	 */
	secrets: string | SecretConfig;
	/**
	 * Whether Lucid may send anonymous technical telemetry. Telemetry is enabled
	 * by default and can also be disabled with `LUCID_TELEMETRY_DISABLED=1`.
	 */
	telemetry?: boolean;
	/**
	 * Whether Lucid checks lucidjs.build every 6 hours for security alerts and announcements,
	 * and shows those for your version as notifications to people with settings access.
	 * Defaults to true. Unconnected sites send nothing about themselves.
	 */
	announcements?: boolean;
	/**
	 * Whether Lucid compares core, the runtime, the database adapter and plugins with their latest
	 * versions on npm, for the diagnostics page and the `dev` and `preview` startup message.
	 * Defaults to true. Requests only ask npm for each package's latest version.
	 */
	updateChecks?: boolean;
	/**
	 * Process-level logger configuration.
	 */
	logger?: {
		/**
		 * Minimum severity to write. Defaults to "info".
		 */
		level?: LogLevel;
		/**
		 * Custom log transport. If not provided, logs default to console output.
		 */
		transport?: LogTransport;
	};
	/** Authentication methods accept a boolean shorthand for `enabled`. */
	auth?: {
		password?:
			| boolean
			| {
					/** Allow password login. Defaults to true. */
					enabled?: boolean;
					/**
					 * Validates new passwords with Standard Schema and keeps the original value.
					 * Defaults to 8 to 128 characters.
					 */
					schema?: StandardSchemaV1<unknown, string>;
			  };
		/** Emails a login link and code. Requires an email adapter. */
		magicLink?:
			| boolean
			| {
					/** Allow magic link login. Defaults to false. */
					enabled?: boolean;
			  };
		/**
		 * Authenticator-based two-factor authentication for password, magic link and provider logins.
		 * Providers with `bypassTwoFactor` leave it to their own checks.
		 */
		twoFactor?:
			| boolean
			| {
					/** Allow authenticator setup. Defaults to true. */
					enabled?: boolean;
					/**
					 * Requires setup and prevents disabling for everyone with `true`, or super admins with
					 * `"super-admins"`. Roles can also require it. Needs `enabled`. Defaults to false.
					 */
					required?: boolean | "super-admins";
			  };
		/**
		 * Passkeys support login, invitations and two-factor challenges, meeting `twoFactor.required`.
		 * Changing the CMS domain requires registering new passkeys.
		 */
		passkeys?:
			| boolean
			| {
					/** Allow passkey registration and login. Defaults to true. */
					enabled?: boolean;
			  };
		/**
		 * The authentication providers to use.
		 */
		providers?: AuthProvider[];
	};
	/**
	 * AI settings, with booleans enabling or disabling all features.
	 *
	 * @example
	 * ```ts
	 * ai: {
	 * 	mediaGeneration: {
	 * 		image: { models: { default: "openai/gpt-image" } },
	 * 		audio: false,
	 * 	},
	 * 	agents: [seoAgent],
	 * }
	 * ```
	 */
	ai?:
		| boolean
		| {
				/**
				 * Allow AI features, including agents, in the admin and API. Defaults to true.
				 */
				enabled?: boolean;
				/** AI-generated chat titles, including manual renames, enabled by default. */
				chatTitles?: boolean;
				/** Media alt text generation, enabled by default. */
				altGeneration?: boolean;
				/** Translating documents' localized fields into other locales, enabled by default. */
				contentTranslation?: boolean;
				/** Text and data generation for plugins and your own code through `toolkit.ai`, enabled by default. */
				customGeneration?: boolean;
				/** Image generation and text to speech for the admin, agents and `toolkit.media`, with all media types enabled by default. */
				mediaGeneration?: MediaGenerationConfig;
				/**
				 * Site context shared with agent and MCP server instructions.
				 * @remarks Sent with every agent request, so keep it short. Plugins can add entries from `configure`.
				 */
				context?: AiContextEntry[];
				/**
				 * Configures saved agent memories, with booleans enabling or disabling both scopes.
				 * @remarks Applicable memories accompany every request unless the agent opts out with `features.memory`.
				 */
				memory?:
					| boolean
					| {
							/** Each person's own preferences. Defaults to a limit of 30. */
							personal?: AgentMemoryScopeConfig;
							/** Guidance agents follow for everyone on the site. Defaults to a limit of 50. */
							shared?: AgentMemoryScopeConfig;
					  };
				/**
				 * `defineAgent` agents, which need a connected Lucid AI account. Defaults to `[lucidAgent]`.
				 * @remarks Set false to turn agents off. To pause one agent and keep its role permissions, set
				 * `enabled: false` on the agent. Plugins can add theirs from `configure`.
				 */
				agents?: AgentDefinition[] | false;
		  };
	/**
	 * Serves tools and skills at `/mcp`, disabled unless configured. It doesn't need a Lucid AI
	 * account, so `ai.enabled` doesn't switch it off.
	 * @remarks Booleans mean `{ enabled }`.
	 *
	 * @example
	 * ```ts
	 * mcp: { tools: [mcpTools.all()] }
	 * ```
	 */
	mcp?:
		| boolean
		| {
				/** Defaults to true once `mcp` is set. */
				enabled?: boolean;
				/**
				 * Tools MCP clients can call, including flattened bundles such as
				 * `mcpTools.all()` and your own `defineTool` tools with an `mcp` block.
				 */
				tools?: (McpToolListItem | readonly McpToolListItem[])[];
				skills?: SkillDefinition[];
		  };
	/**
	 * Content localization settings.
	 */
	localization?: LocalizationConfig;
	/**
	 * Languages for the admin UI and server messages. Translation files come from `directories.translations`.
	 */
	translations?: TranslationsConfig;
	/**
	 * Keyed `defineMigration` migrations run after core migrations, generated collection migrations and collection sync.
	 * @remarks Keys must start with a 13-digit timestamp, such as `1751400000000-example`.
	 */
	migrations?: MigrationDefinition[];
	/**
	 * Keyed, repeatable `defineSeed` seeds, with namespaced plugin keys such as `pages:example`
	 * recommended to avoid collisions.
	 */
	seeds?: SeedDefinition[];
	/**
	 * Email settings.
	 */
	email?: {
		/**
		 * The email from settings.
		 */
		from?: {
			/**
			 * The email address to send emails from.
			 */
			email?: string;
			/**
			 * The name to send emails from.
			 */
			name?: string;
		};
		/**
		 * The email adapter to use. Determines how emails are sent.
		 */
		adapter?:
			| EmailAdapter
			| EmailAdapterInstance
			| Promise<EmailAdapterInstance>;
		/**
		 * Report successful email sends without contacting the email provider. Defaults to false.
		 */
		simulate?: boolean;
		/**
		 * Days after creation during which an email may be resent. Defaults to 7.
		 */
		resendWindowDays?: number;
		/**
		 * Kiln template contents keyed by template name, available without reading files at runtime.
		 */
		templates?: Record<string, string>;
	};
	/**
	 * Captcha settings for the built-in public forms and `toolkit.captcha`.
	 */
	captcha?: CaptchaConfig;
	/**
	 * A CDN in front of Lucid, such as a pull zone. Lucid marks the responses it may keep and purges
	 * them after changes. Only public media is kept, and its URLs then use the CDN's origin.
	 */
	cdn?: CdnConfig;
	/**
	 * Media settings.
	 */
	media?: {
		/**
		 * The storage adapters that store, retrieve and delete media files. A new file goes to an
		 * adapter that lists its type, or else to the first that stores every type. Keep an adapter
		 * listed while it still holds files, as each file is read through the adapter that stored it.
		 * Plugin adapters are added in plugin order, and a project list replaces them.
		 */
		storageAdapters?: MediaStorageAdapterConfig[];
		/**
		 * The delivery adapter used to resolve media URLs and optional transformations.
		 */
		deliveryAdapter?:
			| MediaDeliveryAdapter
			| MediaDeliveryAdapterInstance
			| Promise<MediaDeliveryAdapterInstance>;
		/**
		 * Blanks metadata in place for JPEG, PNG, WebP, HEIC, AVIF, MP4 and MOV admin uploads,
		 * including Motion Photo videos. In-frame data and API or toolkit uploads retain their
		 * original data.
		 */
		metadata?: MediaMetadataConfig;
		/** Upload and total storage limits. */
		limits?: {
			/**
			 * Total storage limit in bytes. Defaults to false, with no limit.
			 */
			storageBytes?: number | false;
			/**
			 * Maximum upload size in bytes. Defaults to 16 MiB.
			 */
			uploadBytes?: number;
			/** Upload size limits in bytes for particular media types, such as larger videos. Other types use `uploadBytes`. */
			uploadBytesByType?: Partial<Record<MediaType, number>>;
		};
		/**
		 * Image settings.
		 */
		images?: {
			/**
			 * Named image variants exposed by the configured delivery adapter.
			 */
			presets?: Record<
				string,
				{
					/** Target width in pixels. */
					width?: number;
					/** Target height in pixels. */
					height?: number;
					/** How the image fits the requested dimensions. Support depends on the delivery adapter. */
					fit?: "cover" | "contain" | "fill" | "inside" | "outside";
					/** Output image format. */
					format?: "webp" | "avif" | "jpeg" | "png";
					/** Output quality from 1 to 100. */
					quality?: number;
					/** Clockwise rotation in degrees. */
					rotate?: 0 | 90 | 180 | 270;
				}
			>;
			/** Lucid CDN caching for locally processed image variants. */
			cache?: {
				/** Store processed variants in the configured media storage. Defaults to true. */
				enabled?: boolean;
				/** Maximum cached variants per source file. Defaults to 10. */
				maxVariantsPerFile?: number;
			};
			/**
			 * If true, the format query parameter will be allowed on the CDN route. If enabled, there is a higher potential for abuse.
			 */
			allowFormatQuery?: boolean;
			/**
			 * The fallback image URL to redirect to when an image cannot be found.
			 */
			fallbackUrl?: string;
		};
		/** Fallback delivery for missing videos. */
		video?: {
			/**
			 * The fallback video URL to redirect to when a video cannot be found.
			 */
			fallbackUrl?: string;
		};
	};
	/**
	 * Queue configuration for durable job delivery.
	 */
	queue?: {
		/**
		 * The queue adapter to use. If omitted, Lucid executes durable jobs inline.
		 */
		adapter?:
			| QueueAdapter
			| QueueAdapterInstance
			| Promise<QueueAdapterInstance>;
	};
	/** Durable `defineJob` jobs registered by the project and its plugins. */
	jobs?: AnyJobDefinition[];
	/** Deploys created with `defineDeploy`, which people with the deploy permissions can run from the admin. */
	deploys?: DeployDefinition[];
	/** Sources of website redirects, asked in order by `toolkit.redirects.resolve()`. Plugins such as the pages plugin add theirs. */
	redirects?: RedirectResolver[];
	/** `defineNotification` types registered by the project and its plugins. */
	notifications?: AnyNotificationDefinition[];
	/** Retention periods for deleted data, job history and notifications, in non-negative whole days. */
	retention?: {
		/** Deleted documents. Defaults to 30. */
		deletedDocuments?: number;
		/** Deleted media. Defaults to 30. */
		deletedMedia?: number;
		/** Deleted users. Defaults to 30. */
		deletedUsers?: number;
		/** Collections removed from your config. Defaults to 30. */
		removedCollections?: number;
		/** Locales removed from your config. Defaults to 30. */
		removedLocales?: number;
		/** Completed jobs and their schedule history. Defaults to 7. */
		completedJobs?: number;
		/** Failed and canceled jobs. Defaults to 30. */
		failedJobs?: number;
		/** Notification retention after the last change, defaulting to 90 days and preserving unresolved to-dos. */
		notifications?: number;
		/** Finished deploy runs. Defaults to 90. */
		deployRuns?: number;
	};
	/**
	 * Hooks to register. Allows you to register custom hooks to run before or after certain events.
	 */
	hooks?: Array<AllHooks>;
	/**
	 * CollectionDefinition instances to register.
	 */
	collections?: CollectionDefinition[];
	/** Browser components and assets. Modules are imported only by the admin build. */
	admin?: AdminConfig;
	/**
	 * Plugins to register. Their defaults provide fallbacks; explicit project settings win.
	 * Plugin configure callbacks run afterwards, then the project configure callback runs last.
	 */
	plugins?: LucidPluginDefinition[];
	/**
	 * Build options.
	 */
	build?: {
		/** The output directory. Defaults to "dist". */
		outDir?: string;
		/**
		 * Extra files to write the collection types to, relative to lucid.config, for front ends in
		 * another folder or package that read content with `@lucidcms/client`, such as
		 * `["../web/src/lucid.d.ts"]`. Type generation rewrites them whenever collections change.
		 */
		clientTypes?: string[];
	};
	/**
	 * Brand configuration for white-labeling your Lucid CMS instance.
	 * The name is used in outgoing emails.
	 */
	brand?: {
		/**
		 * The name of your application or organization.
		 */
		name?: string;
	};
}

/** Runtime configuration after defaults, plugin contributions and configure callbacks have been applied. */
export interface ResolvedLucidConfig {
	access: AccessGroup[];
	url: string;
	siteUrl?: string | Record<string, string>;
	role: LucidRole;
	logger: {
		level: LogLevel;
		transport?: LogTransport;
	};
	directories: Required<ResourceDirectories>;
	sources: ResourceSources;
	db: DatabaseAdapter;
	tables: TableDefinition[];
	transfers: TransferDefinition[];
	migrations: MigrationDefinition[];
	seeds: SeedDefinition[];
	secrets: SecretConfig;
	telemetry: boolean;
	announcements: boolean;
	updateChecks: boolean;
	kv?: {
		adapter?: KvAdapter | KvAdapterInstance | Promise<KvAdapterInstance>;
	};
	auth: {
		password: {
			enabled: boolean;
			schema: StandardSchemaV1<unknown, string>;
		};
		magicLink: {
			enabled: boolean;
		};
		twoFactor: {
			enabled: boolean;
			required: boolean | "super-admins";
		};
		passkeys: {
			enabled: boolean;
		};
		providers: AuthProvider[];
	};
	email: {
		from?: {
			email?: string;
			name?: string;
		};
		adapter?:
			| EmailAdapter
			| EmailAdapterInstance
			| Promise<EmailAdapterInstance>;
		simulate: boolean;
		resendWindowDays: number;
		templates?: Record<string, string>;
	};
	captcha?: CaptchaConfig;
	cdn?: CdnConfig;
	http: {
		security: HttpSecurityConfig;
		docs: {
			enabled: boolean;
		};
		serverTiming: boolean;
		routes: LucidCustomRouteDefinition[];
		extensions: HttpExtension[];
	};
	ai: {
		enabled: boolean;
		chatTitles: boolean;
		altGeneration: boolean;
		contentTranslation: boolean;
		customGeneration: boolean;
		mediaGeneration: Record<
			MediaGenerationType,
			{ enabled: boolean; models: AiModelConfig<string> }
		>;
		context: AiContextEntry[];
		memory: Record<AgentMemoryScope, { enabled: boolean; limit: number }>;
		/** Empty when agents are turned off. */
		agents: AgentDefinition[];
	};
	mcp: {
		enabled: boolean;
		tools: McpToolDefinition[];
		skills: SkillDefinition[];
	};
	localization: LocalizationConfig;
	translations: Required<TranslationsConfig>;
	media: {
		storageAdapters: MediaStorageAdapterConfig[];
		deliveryAdapter?:
			| MediaDeliveryAdapter
			| MediaDeliveryAdapterInstance
			| Promise<MediaDeliveryAdapterInstance>;
		metadata: Required<MediaMetadataConfig>;
		limits: {
			storageBytes: number | false;
			uploadBytes: number;
			uploadBytesByType: Partial<Record<MediaType, number>>;
		};
		images: {
			presets: Record<
				string,
				{
					width?: number;
					height?: number;
					fit?: "cover" | "contain" | "fill" | "inside" | "outside";
					format?: "webp" | "avif" | "jpeg" | "png";
					quality?: number;
					rotate?: 0 | 90 | 180 | 270;
				}
			>;
			cache: {
				enabled: boolean;
				maxVariantsPerFile: number;
			};
			allowFormatQuery: boolean;
			fallbackUrl?: string;
		};
		video: {
			fallbackUrl?: string;
		};
	};
	queue: {
		adapter?:
			| QueueAdapter
			| QueueAdapterInstance
			| Promise<QueueAdapterInstance>;
	};
	jobs: AnyJobDefinition[];
	deploys: DeployDefinition[];
	redirects: RedirectResolver[];
	notifications: AnyNotificationDefinition[];
	retention: Required<NonNullable<LucidConfig["retention"]>>;
	hooks: Array<AllHooks>;
	collections: CollectionDefinition[];
	admin: Required<AdminConfig>;
	plugins: Array<LucidPluginDefinition>;
	brand: {
		name: string;
	};
	build: {
		outDir: string;
		clientTypes: string[];
	};
}
