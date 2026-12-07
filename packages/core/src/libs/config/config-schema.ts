import z from "zod";
import constants from "../../constants/constants.js";
import { defaultPasswordSchema } from "../../constants/default-config.js";
import { mediaTypeSchema } from "../../schemas/media.js";
import type { ResolvedLucidConfig } from "../../types/config.js";
import { adminConfigSchema } from "../admin/schema.js";
import lucidAgent from "../agent/lucid-agent.js";
import { isAgentDefinition } from "../agent/registry.js";
import type { AgentDefinition } from "../agent/types.js";
import { AuthProviderSchema } from "../auth-providers/schema.js";
import type {
	CaptchaAdapter,
	CaptchaAdapterInstance,
} from "../captcha/types.js";
import type { CdnAdapter, CdnAdapterInstance } from "../cdn/types.js";
import type CollectionDefinition from "../collection/definitions/collection/index.js";
import { isCollectionDefinition } from "../collection/definitions/collection/index.js";
import type DatabaseAdapter from "../db/adapter-base.js";
import { isDeployDefinition } from "../deploys/registry.js";
import type { DeployDefinition } from "../deploys/types.js";
import type { EmailAdapter, EmailAdapterInstance } from "../email/types.js";
import type { HttpExtension, HttpExtensionRegister } from "../http/types.js";
import { isJobDefinition } from "../jobs/registry.js";
import type { AnyJobDefinition } from "../jobs/types.js";
import type { KvAdapter, KvAdapterInstance } from "../kv/types.js";
import { LogLevelSchema, LogTransportSchema } from "../logger/schema.js";
import type {
	MediaDeliveryAdapter,
	MediaDeliveryAdapterInstance,
} from "../media-delivery/types.js";
import type { MediaStorageAdapterConfig } from "../media-storage/types.js";
import { isNotificationDefinition } from "../notifications/registry.js";
import type { AnyNotificationDefinition } from "../notifications/types.js";
import { accessGroupSchema } from "../permission/access-config.js";
import { PluginDefinitionSchema } from "../plugins/schema.js";
import type { QueueAdapter, QueueAdapterInstance } from "../queue/types.js";
import type { RedirectResolver } from "../redirects/types.js";
import { defaultDirectories } from "../resources/defaults.js";
import {
	ResourceDirectoriesSchema,
	ResourceSourcesSchema,
} from "../resources/schema.js";
import { isSkillDefinition } from "../skills/registry.js";
import type { SkillDefinition } from "../skills/types.js";
import isStandardSchema from "../standard-schema/is-standard-schema.js";
import type { StandardSchemaV1 } from "../standard-schema/types.js";
import { toMcpTools } from "../tools/define-tool.js";
import { isToolDefinition } from "../tools/registry.js";
import type { McpToolDefinition } from "../tools/types.js";
import { isTransferDefinition } from "../transfer/registry.js";
import type { TransferDefinition } from "../transfer/types.js";
import { mediaGenerationTypes } from "./ai-features.js";
import {
	configHookSchema,
	migrationSchema,
	routeSchema,
	seedSchema,
	tableSchema,
} from "./definition-schemas.js";
import deriveSecrets from "./derive-secrets.js";

const HttpExtensionRegisterSchema = z.custom<HttpExtensionRegister>(
	(data) => typeof data === "function",
	{
		message: "Expected an HTTP extension register function",
	},
);

const HttpExtensionSchema = z.strictObject({
	key: z.string().trim().min(1),
	phase: z.enum(["beforeMiddleware", "afterRoutes", "afterSetup", "fallback"]),
	register: HttpExtensionRegisterSchema,
}) satisfies z.ZodType<HttpExtension>;

const LucidRouteDefinitionSchema = routeSchema;

// TODO: improve all function custom schemas bellow

const MediaDeliveryAdapterSchema = z.custom<
	| MediaDeliveryAdapter
	| MediaDeliveryAdapterInstance
	| Promise<MediaDeliveryAdapterInstance>
>(
	(data) =>
		typeof data === "function" || (typeof data === "object" && data !== null),
	{
		message: "Expected a MediaDeliveryAdapter function",
	},
);

const QueueAdapterSchema = z.custom<
	QueueAdapter | QueueAdapterInstance | Promise<QueueAdapterInstance>
>(
	(data) =>
		typeof data === "function" || (typeof data === "object" && data !== null),
	{
		message: "Expected a queue adapter factory or instance",
	},
);

const JobDefinitionSchema = z.custom<AnyJobDefinition>(isJobDefinition, {
	message: "Expected a job definition created with defineJob",
});

const TransferDefinitionSchema = z.custom<TransferDefinition>(
	isTransferDefinition,
	{
		message: "Expected a transfer definition created with defineTransfer",
	},
);

const NotificationDefinitionSchema = z.custom<AnyNotificationDefinition>(
	isNotificationDefinition,
	{
		message:
			"Expected a notification definition created with defineNotification",
	},
);

const McpToolDefinitionSchema = z.custom<McpToolDefinition>(
	(value) => isToolDefinition(value) && value.kind === "mcp",
	{
		message: "Expected a tool created with defineTool that has an `mcp` block",
	},
);

const SkillDefinitionSchema = z.custom<SkillDefinition>(isSkillDefinition, {
	message: "Expected a skill definition created with defineSkill",
});

const AgentDefinitionSchema = z.custom<AgentDefinition>(isAgentDefinition, {
	message: "Expected an agent definition created with defineAgent",
});

const AiModelConfigSchema = z
	.strictObject({
		default: z.string().min(1).optional(),
		available: z.array(z.string().min(1)).min(1).optional(),
	})
	.refine(
		(models) =>
			!models.default ||
			!models.available ||
			models.available.includes(models.default),
		{ message: "The default model must be one of the available models." },
	);

const enabledShorthand = (value: unknown) =>
	typeof value === "boolean" ? { enabled: value } : value;

const MediaGenerationTypeSchema = z
	.preprocess(
		enabledShorthand,
		z.strictObject({
			enabled: z.boolean().default(true),
			models: AiModelConfigSchema.default({}),
		}),
	)
	.prefault({});

const memoryScopeSchema = (limit: number) =>
	z
		.preprocess(
			enabledShorthand,
			z.strictObject({
				enabled: z.boolean().default(true),
				limit: z
					.number()
					.int()
					.positive()
					.max(constants.agent.memory.maxLimit)
					.default(limit),
			}),
		)
		.prefault({});

const AiConfigSchema = z.strictObject({
	enabled: z.boolean().default(true),
	chatTitles: z.boolean().default(true),
	altGeneration: z.boolean().default(true),
	contentTranslation: z.boolean().default(true),
	customGeneration: z.boolean().default(true),
	mediaGeneration: z
		.preprocess(
			(value) =>
				typeof value === "boolean"
					? Object.fromEntries(
							mediaGenerationTypes.map((type) => [type, value]),
						)
					: value,
			z.strictObject({
				image: MediaGenerationTypeSchema,
				audio: MediaGenerationTypeSchema,
			}),
		)
		.prefault({}),
	context: z
		.array(
			z.strictObject({
				key: z.string().trim().min(1),
				content: z.string().trim().min(1),
			}),
		)
		.default([])
		.refine(
			(entries) =>
				new Set(entries.map((entry) => entry.key)).size === entries.length,
			{ message: "AI context keys must be unique." },
		),
	memory: z
		.preprocess(
			(value) =>
				typeof value === "boolean" ? { personal: value, shared: value } : value,
			z.strictObject({
				personal: memoryScopeSchema(30),
				shared: memoryScopeSchema(50),
			}),
		)
		.prefault({}),
	agents: z
		.union([z.literal(false), z.array(AgentDefinitionSchema)])
		.default([lucidAgent])
		.transform((agents) => agents || []),
});

const McpConfigSchema = z
	.preprocess(
		enabledShorthand,
		z.strictObject({
			enabled: z.boolean().default(true),
			tools: z.preprocess(
				(tools) => (Array.isArray(tools) ? toMcpTools(tools) : tools),
				z.array(McpToolDefinitionSchema).default([]),
			),
			skills: z.array(SkillDefinitionSchema).default([]),
		}),
	)
	.prefault({ enabled: false });

const KvAdapterSchema = z.custom<
	KvAdapter | KvAdapterInstance | Promise<KvAdapterInstance>
>(
	(data) =>
		typeof data === "function" || (typeof data === "object" && data !== null),
	{
		message: "Expected a KvAdapter function",
	},
);

const MediaStorageAdapterSchema = z.custom<MediaStorageAdapterConfig>(
	(data) =>
		typeof data === "function" || (typeof data === "object" && data !== null),
	{
		message: "Expected a MediaStorageAdapter function",
	},
);

const LocaleSchema = z.strictObject({
	label: z.string(),
	code: z.string().regex(constants.formats.locale.pattern, {
		error: (issue) =>
			`Invalid locale code "${issue.input}". ${constants.formats.locale.hint}`,
	}),
	direction: z.enum(["ltr", "rtl"]).default("ltr"),
});

const MetadataSettingSchema = z.enum(["keep", "remove"]);

const CdnAdapterSchema = z.custom<
	CdnAdapter | CdnAdapterInstance | Promise<CdnAdapterInstance>
>(
	(data) =>
		typeof data === "function" || (typeof data === "object" && data !== null),
	{
		message: "Expected a CdnAdapter function",
	},
);

const EmailAdapterSchema = z.custom<
	EmailAdapter | EmailAdapterInstance | Promise<EmailAdapterInstance>
>(
	(data) =>
		typeof data === "function" || (typeof data === "object" && data !== null),
	{
		message: "Expected an EmailAdapter function",
	},
);

const CaptchaAdapterSchema = z.custom<
	CaptchaAdapter | CaptchaAdapterInstance | Promise<CaptchaAdapterInstance>
>(
	(data) =>
		typeof data === "function" || (typeof data === "object" && data !== null),
	{
		message: "Expected a CaptchaAdapter function",
	},
);

//* an absolute website URL, or a path resolved against the CMS's url
const SiteUrlSchema = z.union([
	z.url({ protocol: /^https?$/ }),
	z.string().regex(/^\/(?![/\\])/, "Use a path that starts with /."),
]);

const ContentSecurityPolicySchema = z
	.strictObject({
		defaultSrc: z.array(z.string()).optional(),
		baseUri: z.array(z.string()).optional(),
		childSrc: z.array(z.string()).optional(),
		connectSrc: z.array(z.string()).optional(),
		fontSrc: z.array(z.string()).optional(),
		formAction: z.array(z.string()).optional(),
		frameAncestors: z.array(z.string()).optional(),
		frameSrc: z.array(z.string()).optional(),
		imgSrc: z.array(z.string()).optional(),
		manifestSrc: z.array(z.string()).optional(),
		mediaSrc: z.array(z.string()).optional(),
		objectSrc: z.array(z.string()).optional(),
		sandbox: z.array(z.string()).optional(),
		scriptSrc: z.array(z.string()).optional(),
		scriptSrcAttr: z.array(z.string()).optional(),
		scriptSrcElem: z.array(z.string()).optional(),
		styleSrc: z.array(z.string()).optional(),
		styleSrcAttr: z.array(z.string()).optional(),
		styleSrcElem: z.array(z.string()).optional(),
		upgradeInsecureRequests: z.array(z.string()).optional(),
		workerSrc: z.array(z.string()).optional(),
		requireTrustedTypesFor: z.array(z.string()).optional(),
		trustedTypes: z.array(z.string()).optional(),
	})
	.optional();

const OverridableHeaderSchema = z.union([z.boolean(), z.string()]);

const SecretSchema = z
	.string()
	.length(
		64,
		"Must be 64 characters long, such as one `openssl rand -hex 32` generates.",
	);

const ConfigSchema: z.ZodType<ResolvedLucidConfig> = z.strictObject({
	db: z.custom<DatabaseAdapter>(
		(value) =>
			!!value &&
			typeof value === "object" &&
			"connect" in value &&
			typeof value.connect === "function",
	),
	tables: z.array(tableSchema),
	transfers: z.array(TransferDefinitionSchema),
	access: z.array(accessGroupSchema).default([]),
	directories: ResourceDirectoriesSchema.transform((value) => ({
		...defaultDirectories,
		...value,
	})),
	sources: ResourceSourcesSchema,
	//* trailing slashes are dropped so paths can be appended directly
	url: z
		.url({
			protocol: /^https?$/,
			error:
				"Set url to the CMS's public address, such as https://cms.example.com.",
		})
		.transform((value) => value.replace(/\/+$/, "")),
	siteUrl: z
		.union([SiteUrlSchema, z.record(z.string(), SiteUrlSchema)])
		.optional(),
	role: z.enum(["primary", "content"]),
	http: z.strictObject({
		security: z.strictObject({
			proxy: z
				.union([
					z.strictObject({ hops: z.number().int().min(1) }),
					z.strictObject({ header: z.string().trim().toLowerCase().min(1) }),
				])
				.optional(),
			cors: z
				.strictObject({
					origins: z.array(z.string()).optional(),
					allowHeaders: z.array(z.string()).optional(),
				})
				.optional(),
			headers: z
				.strictObject({
					contentSecurityPolicy: ContentSecurityPolicySchema,
					strictTransportSecurity: OverridableHeaderSchema.optional(),
					xFrameOptions: OverridableHeaderSchema.optional(),
					referrerPolicy: OverridableHeaderSchema.optional(),
					crossOriginResourcePolicy: OverridableHeaderSchema.optional(),
					crossOriginOpenerPolicy: OverridableHeaderSchema.optional(),
					crossOriginEmbedderPolicy: OverridableHeaderSchema.optional(),
				})
				.optional(),
		}),
		docs: z.strictObject({
			enabled: z.boolean(),
		}),
		serverTiming: z.boolean(),
		routes: z.array(LucidRouteDefinitionSchema),
		extensions: z.array(HttpExtensionSchema),
	}),
	secrets: z
		.union(
			[
				SecretSchema,
				z.strictObject({
					encryption: SecretSchema,
					signing: SecretSchema,
					accessToken: SecretSchema,
					refreshToken: SecretSchema,
				}),
			],
			{
				error:
					"Set `secrets` to a 64-character root secret read from your environment, which `openssl rand -hex 32` can generate.",
			},
		)
		.transform((secrets) =>
			typeof secrets === "string" ? deriveSecrets(secrets) : secrets,
		),
	telemetry: z.boolean(),
	announcements: z.boolean(),
	updateChecks: z.boolean(),
	logger: z.strictObject({
		level: LogLevelSchema,
		transport: LogTransportSchema.optional(),
	}),
	auth: z.strictObject({
		password: z.preprocess(
			enabledShorthand,
			z.strictObject({
				enabled: z.boolean(),
				schema: z
					.custom<StandardSchemaV1<unknown, string>>(isStandardSchema, {
						message:
							"Provide a Standard Schema, such as one from Zod, Valibot or ArkType",
					})
					.default(defaultPasswordSchema),
			}),
		),
		magicLink: z.preprocess(
			enabledShorthand,
			z.strictObject({ enabled: z.boolean() }),
		),
		twoFactor: z.preprocess(
			enabledShorthand,
			z.strictObject({
				enabled: z.boolean(),
				//* the boolean shorthand replaces the merged default object
				required: z
					.union([z.boolean(), z.literal("super-admins")])
					.default(false),
			}),
		),
		passkeys: z.preprocess(
			enabledShorthand,
			z.strictObject({ enabled: z.boolean() }),
		),
		providers: z.array(AuthProviderSchema),
	}),
	ai: z
		.preprocess(
			(value) => (typeof value === "boolean" ? { enabled: value } : value),
			AiConfigSchema,
		)
		.prefault({}),
	mcp: McpConfigSchema,
	localization: z.strictObject({
		locales: z.array(LocaleSchema),
		defaultLocale: z.string().nullable(),
	}),
	translations: z.strictObject({
		locales: z.array(LocaleSchema),
		defaultLocale: z.string(),
	}),
	migrations: z.array(
		z.strictObject({
			key: z.string(),
			migration: migrationSchema,
		}),
	),
	seeds: z.array(z.strictObject({ key: z.string(), seed: seedSchema })),
	email: z.strictObject({
		from: z
			.strictObject({
				email: z.string().optional(),
				name: z.string().optional(),
			})
			.optional(),
		simulate: z.boolean(),
		resendWindowDays: z.number().int().min(0),
		adapter: EmailAdapterSchema.optional(),
		templates: z.record(z.string(), z.string()).optional(),
	}),
	captcha: z
		.strictObject({
			adapter: CaptchaAdapterSchema.optional(),
			forms: z
				.union([
					z.literal(false),
					z.strictObject({
						login: z.boolean().optional(),
						magicLink: z.boolean().optional(),
						setup: z.boolean().optional(),
						requestPasswordReset: z.boolean().optional(),
						resetPassword: z.boolean().optional(),
						acceptInvitation: z.boolean().optional(),
						sharePassword: z.boolean().optional(),
					}),
				])
				.optional(),
		})
		.optional(),
	cdn: z
		.strictObject({
			adapter: CdnAdapterSchema.optional(),
		})
		.optional(),
	media: z.strictObject({
		storageAdapters: z.array(MediaStorageAdapterSchema),
		deliveryAdapter: MediaDeliveryAdapterSchema.optional(),
		metadata: z.strictObject({
			location: MetadataSettingSchema,
			serialNumbers: MetadataSettingSchema,
			dateTaken: MetadataSettingSchema,
			people: MetadataSettingSchema,
		}),
		limits: z.strictObject({
			storageBytes: z.union([z.number(), z.literal(false)]),
			uploadBytes: z.number(),
			uploadBytesByType: z.partialRecord(mediaTypeSchema, z.number()),
		}),
		images: z.strictObject({
			presets: z.record(
				z.string(),
				z.strictObject({
					width: z.number().optional(),
					height: z.number().optional(),
					fit: z
						.enum(["cover", "contain", "fill", "inside", "outside"])
						.optional(),
					format: z
						.union([
							z.literal("webp"),
							z.literal("avif"),
							z.literal("jpeg"),
							z.literal("png"),
						])
						.optional(),
					quality: z.number().optional(),
					rotate: z
						.union([
							z.literal(0),
							z.literal(90),
							z.literal(180),
							z.literal(270),
						])
						.optional(),
				}),
			),
			cache: z.strictObject({
				enabled: z.boolean(),
				maxVariantsPerFile: z.number(),
			}),
			allowFormatQuery: z.boolean(),
			fallbackUrl: z.string().optional(),
		}),
		video: z.strictObject({
			fallbackUrl: z.string().optional(),
		}),
	}),
	hooks: z.array(configHookSchema),
	queue: z.strictObject({
		adapter: QueueAdapterSchema.optional(),
	}),
	jobs: z.array(JobDefinitionSchema),
	deploys: z.array(
		z.custom<DeployDefinition>(isDeployDefinition, {
			message: "Expected a deploy created with defineDeploy",
		}),
	),
	redirects: z.array(
		z.custom<RedirectResolver>((value) => typeof value === "function", {
			message: "Expected a redirect resolver function",
		}),
	),
	notifications: z.array(NotificationDefinitionSchema),
	kv: z
		.strictObject({
			adapter: KvAdapterSchema.optional(),
		})
		.optional(),
	collections: z.array(
		z.custom<CollectionDefinition>(isCollectionDefinition, {
			message: "Expected a collection created with CollectionDefinition",
		}),
	),
	admin: adminConfigSchema,
	plugins: z.array(PluginDefinitionSchema),
	build: z.strictObject({
		outDir: z.string(),
		clientTypes: z.array(z.string()),
	}),
	retention: z.strictObject({
		deletedDocuments: z.number().int().nonnegative(),
		deletedMedia: z.number().int().nonnegative(),
		deletedUsers: z.number().int().nonnegative(),
		removedCollections: z.number().int().nonnegative(),
		removedLocales: z.number().int().nonnegative(),
		completedJobs: z.number().int().nonnegative(),
		failedJobs: z.number().int().nonnegative(),
		notifications: z.number().int().nonnegative(),
		deployRuns: z.number().int().nonnegative(),
	}),
	brand: z.strictObject({
		name: z.string(),
	}),
});

export default ConfigSchema;
