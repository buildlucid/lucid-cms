import { aiFeatureAccess } from "@ai-feature-access";
import type { ConnectionStatus, Settings } from "@types";
import { createStore } from "solid-js";
import userPreferencesStore from "@/store/userPreferencesStore/userPreferencesStore";

type AiSettings = NonNullable<Settings["ai"]>;

export type AiFeature = keyof AiSettings["features"];

type SiteStoreT = {
	connection: ConnectionStatus | null;
	/** The default locale's website URL, or null when none is configured. */
	siteUrl: string | null;
	/** Each content locale's website URL, keyed by locale code. */
	siteUrls: Record<string, string>;
	ai: AiSettings;
	reset: () => void;
	/** A content locale's website URL, or the default locale's without a locale or a URL of its own. */
	getSiteUrl: (_locale?: string | null) => string | null;
	isAiFeatureEnabled: (_feature: AiFeature) => boolean;
	hasAnyAiFeatureEnabled: () => boolean;
};

const defaultAiSettings = (): AiSettings => ({
	enabled: true,
	features: {
		imageGeneration: true,
		audioGeneration: true,
		altGeneration: true,
		translation: true,
		customGeneration: true,
		chatTitles: true,
		agents: true,
		mcp: false,
	},
	memory: { personal: true, shared: true },
	agents: [],
});

const [get, set] = createStore<SiteStoreT>({
	connection: null,
	siteUrl: null,
	siteUrls: {},
	ai: defaultAiSettings(),
	reset() {
		set((state) => {
			state.connection = null;
			state.siteUrl = null;
			state.siteUrls = {};
			state.ai = defaultAiSettings();
		});
	},
	getSiteUrl(locale) {
		return (locale ? this.siteUrls[locale] : undefined) ?? this.siteUrl;
	},
	//* When organisation access is unknown, use configuration alone; Lucid still checks remote requests.
	isAiFeatureEnabled(feature) {
		const accessFeature = aiFeatureAccess[feature];
		const access = this.connection?.ai?.features;
		return (
			this.ai.enabled &&
			this.ai.features[feature] &&
			!userPreferencesStore.getAiHidden() &&
			(accessFeature === null || !access || access.includes(accessFeature))
		);
	},
	//* only features billed through Lucid count, so MCP alone does not show AI usage
	//* site-wide AI usage remains visible when features are hidden
	hasAnyAiFeatureEnabled() {
		const { features } = this.ai;
		return (
			this.ai.enabled &&
			(this.ai.agents.length > 0 ||
				features.imageGeneration ||
				features.audioGeneration ||
				features.altGeneration ||
				features.translation ||
				features.customGeneration)
		);
	},
});

const siteStore = {
	get,
	set,
	setConnection(connection: ConnectionStatus | null) {
		set((state) => {
			state.connection = connection;
		});
	},
	setSite(site: Settings["site"] | undefined) {
		set((state) => {
			state.siteUrl = site?.url ?? null;
			state.siteUrls = site?.locales ?? {};
		});
	},
	setAi(ai: Settings["ai"] | undefined) {
		set((state) => {
			state.ai = ai ?? defaultAiSettings();
		});
	},
};

export default siteStore;
