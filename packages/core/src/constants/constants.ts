import type { AgentCoreWidgetKey, AgentLucidToolKey } from "@lucidcms/types";
import type { ErrorCode } from "../types/errors.js";
import type { AiUsageFeatureKey, MediaType } from "../types/response.js";
import emailConstants from "./emails.js";

export default Object.freeze({
	locales: ["en"] as const,
	/** URL paths reserved for Lucid, unavailable to sites and public files. */
	paths: {
		admin: "/admin",
		api: "/api",
		mcp: "/mcp",
		cdn: "/cdn",
		/** Client build files, under `builtAssets.directory`. */
		assets: "/_assets",
	},
	/**
	 * Reserved key prefixes for project and plugin permissions, scopes, jobs and notification
	 * types.
	 */
	reservedKeyAreas: [
		"users",
		"roles",
		"media",
		"emails",
		"jobs",
		"requests",
		"ai",
		"integrations",
		"settings",
		"connection",
		"cache",
		"documents",
		"agents",
		"deploys",
		"account",
		"locales",
		"redirects",
		"mcp",
		"workflows",
		"notifications",
		"core",
		"system",
		"lucid",
	] as const,
	/** Client build files, which Vite names by content hash, so browsers may keep them for good. */
	builtAssets: {
		directory: "_assets",
		cacheControl: "public, max-age=31536000, immutable",
	},
	/** Other public files, which keep their names when they change, so browsers check them each time. */
	publicFiles: {
		cacheControl: "no-cache",
	},
	/** What responses that don't say how they're cached send, so no CDN or proxy shares them. */
	defaultCacheControl: "private, no-store",
	openApiDocsRoute: "/api/documentation",
	urls: {
		localhost: "http://localhost:6543",
	},
	/** HTTP headers Lucid reads or sends. Lucid's own use the `Lucid-` prefix. */
	headers: {
		csrf: "Lucid-CSRF-Token",
		captcha: "Lucid-Captcha-Token",
		idempotencyKey: "Idempotency-Key",
		interfaceLocale: "Lucid-Locale",
		requestId: "X-Request-Id",
		/** Sent on agent run streams, so the admin knows the run before its first event. */
		agentRunId: "Lucid-Agent-Run-Id",
	},
	cookies: {
		csrf: "_csrf",
		refreshToken: "_refresh",
		accessToken: "_access",
		connectionFlowPrefix: "_lucid_connection_flow_",
		authProviderFlowPrefix: "_lucid_auth_provider_flow_",
		twoFactorChallenge: "_two_factor",
	},
	jwt: {
		algorithm: "HS256" as const,
	},
	password: {
		/** Random bytes in a temporary password from `lucidcms users:reset-password`, 16 characters once encoded. */
		temporaryBytes: 12,
		/** Wrong passwords allowed per account in each window, across logins and confirmations. */
		attemptLimit: 10,
		/** Wrong passwords allowed per address in each window, whichever accounts or share links they're for. */
		addressAttemptLimit: 30,
		attemptWindowMs: 15 * 60_000,
	},
	scrypt: {
		N: 2 ** 16, // 65536 iterations
		r: 8,
		p: 1,
		dkLen: 32,
		/**
		 * Hashes run at once per process. Node shares four threads between hashing, session token
		 * checks and file reads, so a flood of logins can't hold them all.
		 */
		concurrency: 2,
	},
	/** Key and code formats with their validation hints. */
	formats: {
		/** Collection, brick, environment, group, access group, workflow stage, preview breakpoint, agent, routine, deploy, skill and adapter keys. */
		key: {
			pattern: /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/,
			hint: 'Use lowercase letters, numbers and single hyphens, starting with a letter, eg. "product-categories".',
		},
		/** Field keys, which name their database columns. */
		fieldKey: {
			pattern: /^[A-Za-z][A-Za-z0-9]*(_[A-Za-z0-9]+)*$/,
			hint: 'Use letters, numbers and single underscores, starting with a letter, eg. "heroImage" or "hero_image".',
		},
		/** Locale codes, which are language tags. */
		locale: {
			pattern: /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/,
			hint: 'Use a language tag, eg. "en", "en-GB" or "pt-BR".',
		},
	},
	fieldBuilder: {
		maxRepeaterDepth: 3,
	},
	collectionBuilder: {
		locked: false,
		revisions: false,
		localized: false,
		autoSave: false,
		scheduling: false,
		orderable: false,
		protectedEnvironments: ["latest", "revision", "snapshot", "proposal"],
		revisionRetentionDays: 30,
		previewExpirationSeconds: 3600,
		previewMaxExpirationSeconds: 604_800,
		publishing: {
			selfApproval: false,
			approvals: 1,
			snapshotVersionType: "snapshot" as const,
			proposalVersionType: "proposal" as const,
			workflow: {
				stageColors: [
					"gray",
					"red",
					"yellow",
					"green",
					"blue",
					"purple",
				] as const,
				color: "gray" as const,
			},
		},
	},
	customFields: {
		link: {
			targets: ["_self", "_blank", "_parent", "_top", "framename"],
		},
		code: {
			languages: [
				"text",
				"javascript",
				"typescript",
				"jsx",
				"tsx",
				"json",
				"html",
				"css",
				"scss",
				"markdown",
				"yaml",
				"bash",
				"sql",
			],
		},
	},
	query: {
		page: 1,
		perPage: 10,
		/** The most items the content API returns per page. Toolkit and admin reads are not capped. */
		maxContentPerPage: 100,
		/** How many levels of related documents content reads fill in, by default and at most. */
		depth: { default: 1, max: 3 },
	},
	email: emailConstants,
	i18n: {
		/** Translation file names, `<locale>.<scope>.json`, such as `en.admin.json`. */
		fileName: /^([^.]+)\.([a-z][a-z0-9-]*)\.json$/,
	},
	build: {
		/** The module server entries import the built project, a `LucidBuild`, from. */
		moduleId: "lucid:build",
		/** The module a framework serving Lucid imports the runtime's `HostedLucid` from. */
		hostedModuleId: "lucid:hosted",
	},
	dev: {
		/** Path prefix for tasks the Vite plugin runs inside the server environment, such as migrations. */
		taskPath: "/__lucid/tasks/",
		/** Header carrying the development server's task token. */
		taskTokenHeader: "x-lucid-task-token",
		/** Hot channel event that carries runtime log entries to Lucid's Vite plugin. */
		logEvent: "lucid:log",
		/** A plugin naming the Vite servers Lucid's commands start to run their tasks. */
		taskServerPlugin: "lucid:task-server",
		/** The dev and preview servers' port when the runtime adapter's options don't set one. */
		defaultPort: 6543,
	},
	notifications: {
		emailJob: { key: "core:send-notification-emails", version: 1 },
		emailDelayMinutes: 10,
		emailBatchSize: 100,
		emailExpiryHours: 24,
		/** Per-type template directory, such as `notifications/deploys/failed`. */
		emailTemplateDirectory: "notifications",
		storageThresholds: [80, 90, 100],
	},
	requests: {
		maxDocuments: 100,
	},
	errors: {
		name: "Error",
		message: "An error occurred",
		status: 500,
		code: "server_error" as const satisfies ErrorCode,
		errors: undefined,
	},
	rateLimit: {
		ttlBufferSeconds: 1,
		scopes: {
			sensitive: { limit: 10, scopeKey: "sensitive" },
			low: { limit: 20, scopeKey: "low" },
			standard: { limit: 60, scopeKey: "standard" },
			stream: { limit: 500, scopeKey: "stream" },
			/** Account changes that check a two-factor code, over a 15 minute window. */
			twoFactor: { limit: 10, scopeKey: "two-factor" },
			/**
			 * Session refreshes, apart from sign-ins. Each open admin refreshes every few minutes, so a
			 * team behind one address would otherwise use up the sign-in limit.
			 */
			refresh: { limit: 60, scopeKey: "refresh" },
		},
	},
	directories: {
		public: "public",
		lucid: ".lucid",
		/** The admin app's folder in the public build output, served at `paths.admin`. */
		admin: "admin",
		/** Plugins' own folders inside `.lucid`, as `pluginDirectory()` returns them. */
		plugins: "plugins",
		pluginPublic: "_plugins",
	},
	typeGeneration: {
		file: "types.d.ts",
		files: {
			core: "types.d.ts",
			client: "client.d.ts",
			writes: "writes.d.ts",
			emails: "emails.d.ts",
		},
		disclaimer:
			"/** This file is generated as a part of the Lucid CMS build process. Do not edit this file manually. */",
		modules: {
			coreTypes: "@lucidcms/core/types",
			clientTypes: "@lucidcms/client/types",
			publicTypes: "@lucidcms/types",
		} as const,
	},
	brickTypes: {
		builder: "builder",
		fixed: "fixed",
		embedded: "embedded",
	} as const,
	db: {
		prefix: "lucid_" as const,
		nameSeparator: "__" as const,
		generatedColumnPrefix: "_" as const,
		//* generated collection index names are "idx_" + their table name + columns, so they all start
		//* with this. Collection migrations only remove indexes with it, leaving manual ones alone
		generatedIndexPrefix: "idx_lucid_document__" as const,
		customFieldTablePrefix: "cf_" as const,
		migrationTable: "lucid_migrations" as const,
		migrationLockTable: "lucid_migrations_lock" as const,
		//* postgres max table name length is 63 bytes
		minTableNameByteLimit: 63,
		//* max length for collection and brick keys. Document, version and field table names always fit,
		//* "lucid_document__{collection-key:32}__ver" is 53 bytes, and toSafeTableName shortens longer
		//* brick, custom field and index names with a hash
		maxBuilderKeyLength: 32,
		//* core migrations use a zero-padded numeric prefix which always sorts before a
		//* 13 digit timestamp, so external migrations can never clash and always run after core
		externalMigrationKeyRegex: /^\d{13}-[a-z0-9][a-z0-9_-]*$/,
	},
	seeds: {
		/** Kebab-case segments, joined by colons when a plugin namespaces its seeds, eg. "pages:example". */
		keyRegex: /^[a-z0-9]+(-[a-z0-9]+)*(:[a-z0-9]+(-[a-z0-9]+)*)*$/,
	},
	transfer: {
		/** Export file format version. */
		format: 1 as const,
		/** How long an import waits for a file download from another site, in milliseconds. */
		downloadTimeout: 60_000,
	},
	logScopes: {
		lucid: "lucid",
		migrations: "migrations",
		scheduler: "scheduler",
		config: "config",
		sync: "sync",
		query: "query",
		http: "http",
		validation: "validation",
		typeGeneration: "type-generation",
		jobs: "jobs",
		kvAdapter: "kv-adapter",
		queueAdapter: "queue-adapter",
		mediaDeliveryAdapter: "media-delivery-adapter",
		mediaStorageAdapter: "media-storage-adapter",
		emailAdapter: "email-adapter",
		captchaAdapter: "captcha-adapter",
		authProvider: "auth-provider",
		ai: "ai",
		deploys: "deploys",
	} as const,
	jobSchedulerCron: "* * * * *",
	csrfExpiration: 604800, // 7 days in seconds
	refreshTokenExpiration: 604800, // 7 days in seconds
	accessTokenExpiration: 300, // 5 minutes in seconds
	authCacheExpiration: 60, // 1 minute in seconds
	passwordResetTokenExpirationMinutes: 15, // 15 minutes
	userInviteTokenExpirationMinutes: 1440, // 24 hours in minutes
	emailChangeTokenExpirationMinutes: 1440, // 24 hours in minutes
	reauthentication: {
		/** Window after login or reauthentication for changing sign-in methods. */
		windowSeconds: 600,
	},
	passwordReset: {
		/** Repeat requests inside this window send nothing. */
		resendCooldownSeconds: 60,
		/** The most reset emails one account can be sent in an hour. */
		hourlyLimit: 5,
	},
	magicLink: {
		/** How long the emailed link and code stay valid. */
		expirationMinutes: 15,
		codeLength: 6,
		/** Code entries allowed per email. The link keeps working after they run out. */
		maxCodeAttempts: 5,
		/** Repeat requests inside this window send nothing, matching the admin's resend timer. */
		resendCooldownSeconds: 60,
		/** The most magic link emails one account can be sent in an hour. */
		hourlyLimit: 5,
	},
	twoFactor: {
		/** How long the code step stays open after the first login step. */
		challengeExpirationMinutes: 10,
		/** Code entries allowed per login before the first step has to be done again. */
		maxChallengeAttempts: 5,
		/** Wrong codes allowed per account per hour, across logins. */
		hourlyAttemptLimit: 10,
		codeLength: 6,
		/** Seconds each authenticator code lasts. */
		periodSeconds: 30,
		/** Accepted clock drift in periods before and after the current step. */
		driftPeriods: 1,
		secretBytes: 20,
		recoveryCodeCount: 10,
		/** Characters per recovery code, shown as two halves joined by a dash. */
		recoveryCodeLength: 10,
	},
	passkeys: {
		/** How long a sign-in or setup prompt has before its challenge expires. Browsers are told the same. */
		challengeExpirationMinutes: 5,
		challengeBytes: 32,
		userHandleBytes: 32,
		maxPerUser: 10,
		nameMaxLength: 50,
		/**
		 * Signing algorithms offered and accepted: EdDSA, ES256 and RS256. Pinned so a runtime that
		 * supports ML-DSA doesn't create passkeys another runtime can't check.
		 */
		algorithms: [-8, -7, -257],
		/** Recorded as the login method for passkey sign-ins. */
		authMethod: "passkey",
		purposes: {
			login: "login",
			registration: "registration",
			/** A login's two-factor step, answered with one of that user's passkeys. */
			twoFactor: "two_factor",
		} as const,
	},
	presignedUrlExpiration: 3600000, // 1 hour in ms
	uploadSessionExpiration: 3600000, // 1 hour in ms
	uploadSessionPartSize: 8 * 1024 * 1024, // 8MiB
	shareLinkExpiration: 86400, // 24 hours in seconds
	documentation:
		"https://lucidjs.build/en/cms/docs/configuration/configuring-lucid-cms/",
	mediaAwaitingSyncInterval: 3600000, // 1 hour in ms
	media: {
		imagePresetQuality: 80,
		processedKey: "processed" as const,
		/** Time before an upload claim with a missing image file counts as abandoned. */
		processedUploadSeconds: 5 * 60,
		/** Maximum time a stored file can remain processing before it fails. */
		processingTimeoutSeconds: 24 * 60 * 60,
		/** Maximum number of processing files checked per run. */
		processingRefreshBatch: 25,
		/** Originals a process reads and resizes at once for new variants, as each is held in memory. Others wait their turn. */
		processingConcurrency: 4,
		previewableTypes: ["image", "video", "audio"] as const,
		/** Public files keep their URL when replaced, binned or made private, so caches only keep them for a minute. */
		publicCacheControl: "public, max-age=60, stale-while-revalidate=60",
		/** Browser-only caching for responses excluded from shared caches. */
		browserCacheControl: "private, max-age=60, stale-while-revalidate=60",
		/** Bounds how long public media stays cached if a purge fails or cannot reach this Worker. */
		sharedCacheTtlSeconds: 5 * 60,
		/** Maximum individual media tags per transaction before purging all media. */
		sharedCachePurgeLimit: 20,
		/** Maximum character count for audio transcripts and agent speech scripts. */
		transcriptMaxLength: 20_000,
		/** How long Lucid's media generation model catalogs are cached. */
		modelCatalogTtlSeconds: 300,
	},
	/** Toolkit AI limits, aligned with the Lucid API. */
	customGeneration: {
		maxInstructionsLength: 20_000,
		maxPromptLength: 100_000,
		/** Maximum structured-output schema length in characters. */
		maxSchemaLength: 50_000,
		minOutputTokens: 256,
		maxOutputTokens: 32_000,
		/** Text model catalog cache lifetime. */
		modelCatalogTtlSeconds: 300,
	},
	/** Bug reports sent to Lucid through the connection. Matches what the Lucid API accepts. */
	bugReports: {
		maxImages: 3,
		/** Per image, after the admin re-encodes it. */
		maxImageBytes: 4 * 1024 * 1024,
		maxMessageLength: 20_000,
		maxDiagnosticsLength: 50_000,
		maxPageLength: 500,
	},
	/** Cache lifetimes for npm versions and failed lookups. */
	updateChecks: {
		ttlSeconds: 12 * 60 * 60,
		failedTtlSeconds: 60 * 60,
	},
	connection: {
		scope: "cms" as const,
		pendingExpirationSeconds: 300,
		accessTokenCacheThresholdSeconds: 60,
		/** Recheck interval in seconds for stored connection status and organization AI access. */
		statusRecheckIntervalSeconds: 300,
		/** Status check claim lifetime. Covers both remote requests. */
		checkClaimSeconds: 30,
		/** Cooldown in seconds for forced organization AI access refreshes. */
		aiAccessRefreshCooldownSeconds: 60,
		remoteRequestTimeoutMs: 10_000,
	},
	agent: {
		defaultTitle: "New chat",
		titleLength: 80,
		/** The most media one preview gallery shows. */
		previewMediaLimit: 8,
		previewMediaTypes: ["image", "video", "audio"] satisfies MediaType[],
		/** The most media a person can pick for one lucid_media_select call. */
		selectMediaLimit: 10,
		memory: {
			/** Maximum memory length in characters; longer guidance belongs in site context or a skill. */
			contentChars: 300,
			/** Maximum memories replaced or deleted in one tool call. */
			changeLimit: 10,
			/** Maximum per-scope limit to bound memory context in agent requests. */
			maxLimit: 100,
		},
		/** Lucid's widgets, with reserved interaction keys available only to the core tools listed in `tools`. */
		widgets: {
			previewMedia: "lucid-media-preview" satisfies AgentCoreWidgetKey,
			mediaSelect: "lucid-media-select" satisfies AgentCoreWidgetKey,
			imageSettings: "lucid-image-settings" satisfies AgentCoreWidgetKey,
			audioSettings: "lucid-audio-settings" satisfies AgentCoreWidgetKey,
			memoryReview: "lucid-memory-review" satisfies AgentCoreWidgetKey,
			question: "lucid-question" satisfies AgentCoreWidgetKey,
			/** Asks the open admin screen to answer a builder tool without showing a widget. */
			screen: "lucid-screen" satisfies AgentCoreWidgetKey,
			/** Lists what a builder update changed, linking to each field. */
			builderChanges: "lucid-builder-changes" satisfies AgentCoreWidgetKey,
			/** Lists the references a tool call linked to the chat. */
			references: "lucid-references" satisfies AgentCoreWidgetKey,
			confirmation: "lucid-tool-confirmation" satisfies AgentCoreWidgetKey,
			confirmationBatch:
				"lucid-tool-confirmation-batch" satisfies AgentCoreWidgetKey,
			/** Links a sub-agent start call to the sub-agent's chat. */
			subagent: "lucid-subagent" satisfies AgentCoreWidgetKey,
			/** Pauses a run until its sub-agents finish, answered by the runner rather than a person. */
			subagentWait: "lucid-subagent-wait" satisfies AgentCoreWidgetKey,
			reservedPrefix: "lucid-",
			/** Reserved interaction and result widget keys allowed for each core tool, by key. Only tools core defines qualify. */
			tools: {
				lucid_media_select: ["lucid-media-select"],
				lucid_media_generate_image: [
					"lucid-image-settings",
					"lucid-media-preview",
				],
				lucid_media_edit_image: ["lucid-image-settings", "lucid-media-preview"],
				lucid_media_generate_audio: [
					"lucid-audio-settings",
					"lucid-media-preview",
				],
				lucid_builder_read: ["lucid-screen"],
				lucid_builder_update: ["lucid-screen", "lucid-builder-changes"],
				lucid_builder_focus: ["lucid-screen"],
				lucid_memories_save: ["lucid-memory-review"],
				lucid_memories_delete: ["lucid-memory-review"],
				lucid_subagents_start: ["lucid-subagent"],
				lucid_subagents_wait: ["lucid-subagent-wait"],
			} satisfies Partial<
				Record<AgentLucidToolKey | "lucid_media_select", AgentCoreWidgetKey[]>
			>,
		},
		/** Agent and MCP tool keys starting with this are reserved for Lucid's own tools. */
		reservedToolPrefix: "lucid_",
		runStatuses: {
			active: ["queued", "running", "waiting", "interrupted"],
			/** Active runs that are not waiting on a person. */
			working: ["queued", "running", "interrupted"],
			terminal: ["completed", "failed", "canceled"],
		},
		/** Input statuses still to be delivered to a run. */
		deliverableInputStatuses: ["pending", "claimed"],
		/** Features whose agent usage is settled against the remote request. */
		usageFeatureKeys: [
			"agent.chat",
			"agent.compact",
			"web.search",
			"web.fetch",
			"media.image.generate",
			"media.audio.generate",
		] satisfies AiUsageFeatureKey[],
		/** Feature version used for agent usage, fixed to each feature's first version. */
		usageFeatureVersion: "v1",
		limits: {
			routineNudges: 2,
			recoveries: 3,
			/** Serialized size of the model's output in one turn. */
			partsChars: 262_144,
			/** Serialized size of the data a tool saves for its interaction widget. */
			interactionDataChars: 100_000,
			/** Maximum serialized interaction response size, allowing builder reads to return unsaved document content. */
			responseChars: 2_000_000,
		},
		/** A slice is one uninterrupted stretch of execution before it hands off to the queue. */
		sliceMs: 240_000,
		/** How long a step may run past `sliceMs` before the session's signal aborts it. One `leaseMs` later the slice stops waiting on it and interrupts the run for recovery. */
		sliceOverrunMs: 300_000,
		readConcurrency: 3,
		streamReplay: {
			events: 512,
			bytes: 256 * 1024,
			runs: 64,
			retentionMs: 60_000,
		},
		leaseMs: 60_000,
		heartbeatMs: 15_000,
		replySaveIntervalMs: 1_000,
		watchIntervalMs: 1_000,
		staleQueuedMs: 120_000,
		/**
		 * How long a run waits on its person before they are notified, so someone still in the chat
		 * can answer first.
		 */
		inputNotifyDelayMs: 120_000,
		/** Builder response timeout, checked each agent tick before reporting the screen as closed. */
		screenCallTimeoutMs: 30_000,
		subagents: {
			/** The most sub-agents one chat can have working at once. */
			activeLimit: 4,
			/** The longest sub-agent reply passed back to its parent, in characters. Longer replies are read with lucid_subagents_read. */
			replyChars: 8_000,
		},
		batchSize: 50,
		modelCatalogTtlSeconds: 300,
		routineEvents: {
			/** Quiet period in milliseconds used to batch changes into one run. */
			quietMs: 60_000,
			/** Maximum batching wait in milliseconds before a routine becomes eligible to start. */
			maxWaitMs: 600_000,
			/** Maximum changed resources per run, leaving the rest queued. */
			subjectsPerRun: 25,
			/** Queued-event lifetime in milliseconds, including when an agent is unavailable. */
			expiryMs: 86_400_000,
		},
	} as const,
	deploys: {
		/** Seconds of quiet after the last trigger before a deploy starts, unless it sets `debounceSeconds`. */
		debounceSeconds: 60,
		/** Seconds a deploy waits at most after its first trigger, unless it sets `maxWaitSeconds`. */
		maxWaitSeconds: 900,
		/** Seconds before an unfinished run times out, unless the deploy or its provider sets one. */
		timeoutSeconds: 1800,
		/** How long providers wait for a host to answer. */
		requestTimeoutMs: 15_000,
		/** Finished runs returned with each deploy, for its recent history. */
		recentRuns: 20,
	} as const,
	documentEditors: {
		/** Heartbeat expiry, allowing 30-second admin heartbeats to slow to a minute in hidden tabs. */
		ttlMs: 90_000,
		/** The error code of a save refused because another tab took over the document. */
		heldCode: "document_held" satisfies ErrorCode,
	} as const,
	oauth: {
		accessTokenExpirationSeconds: 300,
		authorizationCodeExpirationSeconds: 300,
		authorizationRequestExpirationSeconds: 300,
		refreshTokenExpirationSeconds: 2_592_000,
		clientMetadataTimeoutMs: 5_000,
		clientMetadataMaxBytes: 5_120,
	} as const,
	endpoints: {
		lucidRemoteApiDomain: "https://api.lucidcms.io",
	},
	config: {
		filename: "lucid.config",
		extensions: [".ts", ".js", ".mjs", ".mts"],
	},
	queue: {
		maxAttempts: 3,
		maxConcurrentJobs: 5,
		batchSize: 10,
	},
	userTokens: {
		passwordReset: "password_reset",
		refresh: "refresh",
		invitation: "invitation",
		emailChangeConfirm: "email_change_confirm",
		emailChangeRevert: "email_change_revert",
		magicLink: "magic_link",
		twoFactorChallenge: "two_factor_challenge",
	} as const,
	refreshTokenRevokeReasons: {
		logout: "logout",
		rotated: "rotated",
		revokeAll: "revoke_all",
		reuseDetected: "reuse_detected",
		accountRevokeAll: "account_revoke_all",
		adminRevokeAll: "admin_revoke_all",
		emailChangeReverted: "email_change_reverted",
		passwordChanged: "password_changed",
		passwordReset: "password_reset",
		twoFactorReset: "two_factor_reset",
		passkeysReset: "passkeys_reset",
		twoFactorRequired: "two_factor_required",
		userLocked: "user_locked",
		userDeleted: "user_deleted",
	} as const,
	userTokenRevokeReasons: {
		passwordResetUsed: "password_reset_used",
		passwordResetSuperseded: "password_reset_superseded",
		invitationAccepted: "invitation_accepted",
		invitationResent: "invitation_resent",
		emailChangeConfirmed: "email_change_confirmed",
		emailChangeCanceled: "email_change_canceled",
		emailChangeReverted: "email_change_reverted",
		emailChangeSuperseded: "email_change_superseded",
		magicLinkUsed: "magic_link_used",
		magicLinkSuperseded: "magic_link_superseded",
		twoFactorChallengePassed: "two_factor_challenge_passed",
		twoFactorRemoved: "two_factor_removed",
		expired: "expired",
	} as const,
	emailChangeRequestStatuses: {
		pending: "pending",
		confirmed: "confirmed",
		canceled: "canceled",
		reverted: "reverted",
		superseded: "superseded",
	} as const,
	securityAudit: {
		actions: {
			emailChange: "email_change",
			passwordChange: "password_change",
			roleChange: "role_change",
			authProviderUnlink: "auth_provider_unlink",
			twoFactorChange: "two_factor_change",
			passkeyChange: "passkey_change",
		},
		redactedValue: "[REDACTED]",
	} as const,
	authState: {
		actionTypes: {
			invitation: "invitation",
			authLink: "authenticated-link",
			login: "login",
		} as const,
		defaultRedirectPath: "/admin",
		defaultErrorRedirectPath: "/admin/login",
		/** Admin route for provider logins requiring a two-factor step. */
		twoFactorPath: "/admin/two-factor",
		ttl: 600000,
	},
});
