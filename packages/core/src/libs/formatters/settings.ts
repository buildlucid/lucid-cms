import type { ResolvedLucidConfig } from "../../types/config.js";
import type { LucidActor } from "../../types/hono.js";
import type { Settings, SettingsInclude } from "../../types/response.js";
import type { ServiceContext } from "../../utils/services/types.js";
import { getAgents } from "../agent/registry.js";
import { aiFeatureFlags, isAiFeatureEnabled } from "../config/ai-features.js";
import { Permissions } from "../permission/definitions.js";
import hasAccess from "../permission/has-access.js";
import { getMcpToolRegistry } from "../tools/registry.js";

interface SettingsPropsT {
	mediaStorageUsed: number;
	processedImageCount: number;
	mediaStorageAdapterEnabled: boolean;
	mediaStorageAdapterKeys: string[];
	emailAdapterKey: string;
	captchaAdapterKey: string | null;
	cdnAdapterKey: string | null;
	emailSimulated: boolean;
	emailTemplates: string[];
	mediaDeliveryAdapterKey: string;
	runtimeKey: string | null;
	queueKey: string;
	kvKey: string;
	databaseKey: string;
	siteUrl: string | null;
	siteUrls: Record<string, string>;
}

const formatSingle = (props: {
	settings: SettingsPropsT;
	config: ResolvedLucidConfig;
	/** Translates agent, tool and routine copy for the current viewer. */
	translate: ServiceContext["translate"];
	includes: SettingsInclude[] | undefined;
	authUser?: LucidActor;
}): Settings => {
	const includes = props.includes ?? [];
	if (includes.length === 0) return {};

	const includeSet = new Set(includes);
	const response: Settings = {};

	if (includeSet.has("site")) {
		response.site = {
			url: props.settings.siteUrl,
			locales: props.settings.siteUrls,
		};
	}

	if (includeSet.has("ai")) {
		response.ai = {
			enabled: props.config.ai.enabled,
			agents: getAgents(props.config).map((agent) => ({
				key: agent.key,
				name: props.translate(agent.name),
				sidebar: agent.sidebar,
			})),
			features: aiFeatureFlags(props.config.ai),
			memory: {
				personal: props.config.ai.memory.personal.enabled,
				shared: props.config.ai.memory.shared.enabled,
			},
		};
	}

	if (includeSet.has("email")) {
		response.email = {
			simulated: props.settings.emailSimulated,
			templates: props.settings.emailTemplates,
			//* unset env vars leave undefined fields, which JSON consumers such as tools reject
			from: props.config.email?.from
				? {
						...(props.config.email.from.email !== undefined && {
							email: props.config.email.from.email,
						}),
						...(props.config.email.from.name !== undefined && {
							name: props.config.email.from.name,
						}),
					}
				: null,
		};
	}

	if (includeSet.has("media")) {
		const storageTotal = props.config.media.limits.storageBytes;
		const storageRemaining =
			storageTotal === false
				? null
				: storageTotal - props.settings.mediaStorageUsed;

		response.media = {
			enabled: props.settings.mediaStorageAdapterEnabled,
			storage: {
				total: storageTotal === false ? null : storageTotal,
				remaining: storageRemaining,
				used: props.settings.mediaStorageUsed,
			},
			processed: {
				stored: props.config.media.images.cache.enabled,
				imageLimit: props.config.media.images.cache.maxVariantsPerFile,
				total: props.settings.processedImageCount,
			},
		};
	}

	const canReadSystem = hasAccess({
		user: props.authUser,
		requiredPermissions: [Permissions.SettingsRead],
	});

	if (includeSet.has("mcp") && canReadSystem) {
		response.mcp = {
			enabled: isAiFeatureEnabled(props.config, "mcp"),
			tools: Array.from(getMcpToolRegistry(props.config).values(), (tool) => ({
				name: tool.name,
				description: tool.description,
			})),
		};
	}

	if (includeSet.has("agents") && canReadSystem) {
		response.agents = {
			enabled: isAiFeatureEnabled(props.config, "agents"),
			agents: getAgents(props.config).map((agent) => ({
				key: agent.key,
				name: props.translate(agent.name),
				description: props.translate(agent.description),
				sidebar: agent.sidebar,
				tools: agent.tools.map((tool) => ({
					name: tool.name,
					title: props.translate(tool.title),
				})),
				routines: agent.routines.map((routine) => ({
					key: routine.key,
					name: props.translate(routine.name),
				})),
			})),
		};
	}

	if (includeSet.has("system") && canReadSystem) {
		response.system = {
			runtime: props.settings.runtimeKey,
			database: props.settings.databaseKey,
			kv: props.settings.kvKey,
			queue: props.settings.queueKey,
			mediaStorage: props.settings.mediaStorageAdapterKeys,
			email: props.settings.emailAdapterKey,
			mediaDelivery: props.settings.mediaDeliveryAdapterKey,
			captcha: props.settings.captchaAdapterKey,
			cdn: props.settings.cdnAdapterKey,
		};
	}

	return response;
};

export default {
	formatSingle,
};
