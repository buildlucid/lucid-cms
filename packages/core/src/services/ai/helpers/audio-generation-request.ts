import type { MediaAudioGenerateV1Request } from "../../../libs/lucid-remote/services/generate-cms-ai/type.js";
import type { MediaGenerationModels } from "../../../types/response.js";

/**
 * Builds a speech request. Unsupported voices use the model default and delivery instructions require
 * model support.
 */
const audioGenerationRequest = (
	model: MediaGenerationModels["audio"],
	preferred: {
		script: string;
		instructions?: string | null;
		voice?: string | null;
	},
): Pick<MediaAudioGenerateV1Request, "input" | "generation"> => ({
	input: [
		{ type: "text", role: "script", value: preferred.script },
		...(model.instructions && preferred.instructions
			? [
					{
						type: "text" as const,
						role: "user-instruction" as const,
						value: preferred.instructions,
					},
				]
			: []),
	],
	generation: {
		model: model.id,
		voice:
			model.voices.find((voice) => voice.id === preferred.voice)?.id ??
			model.defaultVoice,
	},
});

export default audioGenerationRequest;
