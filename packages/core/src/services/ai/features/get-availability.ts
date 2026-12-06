import { isAiFeatureEnabled } from "../../../libs/config/ai-features.js";
import { lucidRemoteConnectionsFormatter } from "../../../libs/formatters/index.js";
import type { AiFeature } from "../../../types/response.js";
import type { ServiceFn } from "../../../utils/services/types.js";
import { resolveEffectiveConnection } from "../../connection/storage.js";

const toolkitFeatures = [
	"customGeneration",
	"altGeneration",
	"imageGeneration",
	"audioGeneration",
	"contentTranslation",
] as const satisfies readonly AiFeature[];

type ToolkitFeature = (typeof toolkitFeatures)[number];

/**
 * Unavailable features report whether config, the account connection or organization access blocks
 * them.
 */
export type AiFeatureAvailability =
	| { available: true; reason: null }
	| { available: false; reason: "config" | "connection" | "organization" };

/** Checks feature availability from config and the last verified connection. */
const getAvailability: ServiceFn<
	[],
	Record<ToolkitFeature, AiFeatureAvailability>
> = async (context) => {
	const connection = await resolveEffectiveConnection(context);
	if (connection.error) return connection;

	const status = lucidRemoteConnectionsFormatter.formatStatus(
		context,
		connection.data,
	);
	const access = status.ai?.features;

	const availability = (feature: ToolkitFeature): AiFeatureAvailability => {
		if (!isAiFeatureEnabled(context.config, feature)) {
			return { available: false, reason: "config" };
		}
		if (status.status !== "connected") {
			return { available: false, reason: "connection" };
		}
		if (!isAiFeatureEnabled(context.config, feature, access)) {
			return { available: false, reason: "organization" };
		}
		return { available: true, reason: null };
	};

	return {
		error: undefined,
		data: {
			customGeneration: availability("customGeneration"),
			altGeneration: availability("altGeneration"),
			imageGeneration: availability("imageGeneration"),
			audioGeneration: availability("audioGeneration"),
			contentTranslation: availability("contentTranslation"),
		},
	};
};

export default getAvailability;
