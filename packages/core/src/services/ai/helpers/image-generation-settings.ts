import type { MediaImageGenerateV1Request } from "../../../libs/lucid-remote/services/generate-cms-ai/type.js";
import type { MediaGenerationModels } from "../../../types/response.js";

/**
 * Uses supported preferences, defaulting to WebP, automatic quality and the model's first aspect ratio
 * where available.
 */
const imageGenerationSettings = (
	model: MediaGenerationModels["image"],
	preferred: {
		aspectRatio?: string | null;
		resolution?: string | null;
		quality?: string | null;
		outputFormat?: string | null;
	},
): MediaImageGenerateV1Request["generation"] => {
	const supported = (
		options: string[],
		...values: (string | null | undefined)[]
	) => values.find((value) => value && options.includes(value)) ?? undefined;

	return {
		model: model.id,
		aspectRatio:
			supported(model.aspectRatios, preferred.aspectRatio) ??
			model.aspectRatios[0] ??
			"auto",
		resolution: supported(model.resolutions, preferred.resolution),
		quality: supported(model.qualities, preferred.quality, "auto"),
		outputFormat: supported(
			model.outputFormats,
			preferred.outputFormat,
			"webp",
		),
	};
};

export default imageGenerationSettings;
