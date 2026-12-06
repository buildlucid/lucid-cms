import type { AiAccessFeature, AiFeature } from "../../types/response.js";

/** Maps CMS features to the organization AI access each needs. */
export const aiFeatureAccess = {
	chatTitles: "chat_titles",
	altGeneration: "alt_text",
	imageGeneration: "image_generation",
	audioGeneration: "audio_generation",
	contentTranslation: "translation",
	customGeneration: "custom_generation",
	agents: "agent",
} as const satisfies Record<AiFeature, AiAccessFeature>;
