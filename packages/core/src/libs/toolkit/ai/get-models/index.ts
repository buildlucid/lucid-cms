import type {
	MediaGenerationModelCatalog,
	MediaGenerationType,
	TextGenerationModelCatalog,
} from "../../../../types/response.js";
import type {
	ServiceContext,
	ServiceResponse,
} from "../../../../utils/services/types.js";
import { runToolkitService } from "../../utils.js";
import { inputSchema } from "./schema.js";

export type ToolkitAiModelCatalogs = {
	text: TextGenerationModelCatalog;
	image: MediaGenerationModelCatalog<"image">;
	audio: MediaGenerationModelCatalog<"audio">;
};

export type ToolkitAiModelType = keyof ToolkitAiModelCatalogs;

const readMediaModels = async <Type extends MediaGenerationType>(
	context: ServiceContext,
	type: Type,
) => {
	const { default: getMediaModelOptions } =
		await import("../../../../services/ai/features/get-media-model-options.js");

	return getMediaModelOptions(context, { type });
};

const readers: {
	[Type in ToolkitAiModelType]: (
		context: ServiceContext,
	) => ServiceResponse<ToolkitAiModelCatalogs[Type]>;
} = {
	text: async (context) => {
		const { default: getTextModelOptions } =
			await import("../../../../services/ai/features/get-text-model-options.js");

		return getTextModelOptions(context);
	},
	image: (context) => readMediaModels(context, "image"),
	audio: (context) => readMediaModels(context, "audio"),
};

/**
 * Lists allowed models in organisation order with the default. Media models also respect
 * `ai.mediaGeneration`.
 */
const getModels = <Type extends ToolkitAiModelType>(
	context: ServiceContext,
	input: { type: Type },
): ServiceResponse<ToolkitAiModelCatalogs[Type]> =>
	runToolkitService({
		schema: inputSchema,
		input,
		handler: () => readers[input.type](context),
		name: {
			key: "core.toolkit.ai.get.models.error.name",
			defaultMessage: "AI Toolkit Error",
		},
		message: {
			key: "core.toolkit.ai.get.models.error.message",
			defaultMessage: "Lucid toolkit could not fetch the AI models.",
		},
	});

export default getModels;
