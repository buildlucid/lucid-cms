import type { AgentMemoryScope, AgentSummary } from "../agent/types.js";
import type { AiAccessFeature, AiFeature } from "../ai/types.js";

export type SettingsInclude =
	| "email"
	| "media"
	| "system"
	| "ai"
	| "mcp"
	| "agents"
	| "site";

export interface Settings {
	site?: {
		/** The default locale's website URL, or null when none is configured. */
		url: string | null;
		/** Each content locale's website URL, keyed by locale code. Locales without their own use the default locale's. */
		locales: Record<string, string>;
	};
	ai?: {
		enabled: boolean;
		agents: AgentSummary[];
		features: Record<AiFeature, boolean>;
		/** Whether each memory scope is turned on. */
		memory: Record<AgentMemoryScope, boolean>;
	};
	email?: {
		simulated: boolean;
		templates: string[];
		from: {
			email?: string;
			name?: string;
		} | null;
	};
	media?: {
		enabled: boolean;
		storage: {
			total: number | null;
			remaining: number | null;
			used: number | null;
		};
		processed: {
			stored: boolean;
			imageLimit: number;
			total: number | null;
		};
	};
	mcp?: {
		enabled: boolean;
		tools: {
			key: string;
			description: string;
		}[];
	};
	/** The agents in use, as defined in code. */
	agents?: {
		enabled: boolean;
		agents: {
			key: string;
			label: string;
			description: string;
			sidebar: boolean;
			tools: {
				key: string;
				label: string;
			}[];
			routines: {
				key: string;
				label: string;
			}[];
		}[];
	};
	system?: {
		runtime: string | null;
		database: string;
		kv: string;
		queue: string;
		/** Every configured storage adapter's key. */
		mediaStorage: string[];
		email: string;
		mediaDelivery: string;
		captcha: string | null;
		/** The CDN adapter's key, or null when there is no CDN in front of Lucid. */
		cdn: string | null;
	};
}

export type MediaStorageOptionName = "media_storage_used";

export type OptionsName = MediaStorageOptionName;

export interface Option {
	name: OptionsName;
	valueText: string | null;
	valueInt: number | null;
	valueBool: boolean | null;
}

export type ConnectionState = "connected" | "disconnected" | "revoked";

export interface ConnectionStatus {
	status: ConnectionState;
	connection: {
		id: string;
		name: string | null;
		status: "active";
		clientName: string;
		clientOrigin: string | null;
	} | null;
	organization: {
		id: string;
		name: string;
	} | null;
	/** The AI features the organization allows this CMS to use. */
	ai: {
		features: AiAccessFeature[];
	} | null;
	scope: "cms";
	resource: string;
	lastAttempt: number | null;
	lastVerified: number | null;
	errorKey: string | null;
	warning: boolean;
}
