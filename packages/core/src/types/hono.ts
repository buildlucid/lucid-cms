import type { Context } from "hono";
import type {
	EnvironmentVariables,
	Locale,
	ResolvedLucidConfig,
	UserPermission,
} from "../exports/types.js";
import type { AgentRunnerInstance } from "../libs/agent/types.js";
import type { CaptchaAdapterInstance } from "../libs/captcha/types.js";
import type { CdnAdapterInstance } from "../libs/cdn/types.js";
import type LucidDatabase from "../libs/db/client/lucid-database.js";
import type { EmailAdapterInstance } from "../libs/email/types.js";
import type { TranslationStore } from "../libs/i18n/types.js";
import type { KvAdapterInstance } from "../libs/kv/types.js";
import type { ResolvedMediaDelivery } from "../libs/media-delivery/types.js";
import type { ResolvedMediaStorageAdapter } from "../libs/media-storage/types.js";
import type { ExternalScope } from "../libs/permission/external-scopes.js";
import type { QueueAdapterInstance } from "../libs/queue/types.js";
import type {
	AdapterRuntimeContext,
	SharedCachePolicy,
} from "../libs/runtime/types.js";

/** Authenticated admin identity and permissions set by `middleware.authenticate`. */
export type LucidUser = {
	id: number;
	username: string;
	email: string;
	superAdmin: boolean;
	permissions: UserPermission["permissions"] | undefined;
};

/** Trusted system actor with every permission and no user attribution. */
export type LucidSystemActor = {
	id: null;
	superAdmin: true;
	permissions: undefined;
};

/** Who performs an action: a user with their permissions, or the system. */
export type LucidActor = LucidUser | LucidSystemActor;

/** Admin identity with the verified access token metadata. */
export type LucidAuth = LucidUser & {
	exp: number;
	iat: number;
	nonce: string;
	/** Last login or reauthentication time, in seconds. */
	authTime: number;
};

export type LucidAccessToken = Pick<
	LucidAuth,
	"id" | "exp" | "iat" | "nonce" | "authTime"
> & {
	/** The user's session version when it was issued. Ending every session moves it on, which stops this token. */
	sessionVersion: number;
};

type LucidExternalAuthBase = {
	scopes: ExternalScope[];
};

export type LucidApiKeyExternalAuth = LucidExternalAuthBase & {
	credential: {
		type: "api-key";
		integrationId: number;
	};
	principal:
		| {
				type: "system";
		  }
		| {
				type: "user";
				userId: number;
		  };
};

export type LucidOAuthExternalAuth = LucidExternalAuthBase & {
	credential: {
		type: "oauth";
		grantId: number;
		clientId: string;
	};
	principal:
		| {
				type: "system";
		  }
		| {
				type: "user";
				userId: number;
		  };
};

/** External credential, scopes and principal set by `middleware.externalAuthentication`. */
export type LucidExternalAuth =
	| LucidApiKeyExternalAuth
	| LucidOAuthExternalAuth;

export type LucidLocale = {
	code: Locale["code"];
};

export type LucidExecutionContext = {
	waitUntil: (promise: Promise<unknown>) => void;
	passThroughOnException?: () => void;
};

export type LucidHonoVariables = {
	config: ResolvedLucidConfig;
	db: LucidDatabase;
	translationStore: TranslationStore;
	runtimeContext: AdapterRuntimeContext;
	queue: QueueAdapterInstance;
	kv: KvAdapterInstance;
	mediaStorage: ResolvedMediaStorageAdapter[];
	mediaDelivery: ResolvedMediaDelivery;
	email: EmailAdapterInstance;
	captcha: CaptchaAdapterInstance | null;
	cdn: CdnAdapterInstance | null;
	agentRunner: AgentRunnerInstance | null;
	requestId: string;
	auth: LucidAuth;
	externalAuth: LucidExternalAuth;
	externalUserId: number;
	locale: LucidLocale;
	env: EnvironmentVariables | null;
	cf: unknown | null;
	ctx: LucidExecutionContext | null;
	/** Set once the response is marked for the shared caches, which every request it answers then shares. */
	sharedCachePolicy: SharedCachePolicy | undefined;
};

export type LucidHonoGeneric = {
	Variables: LucidHonoVariables;
};

/** Hono request context carrying Lucid variables. Prefer defineRoute or defineMiddleware for direct access to service helpers. */
export type LucidHonoContext = Context<LucidHonoGeneric>;
