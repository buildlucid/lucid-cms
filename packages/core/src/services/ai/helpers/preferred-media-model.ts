import { copy } from "../../../libs/i18n/index.js";
import type {
	MediaGenerationModels,
	MediaGenerationType,
} from "../../../types/response.js";
import namesModel from "../../../utils/helpers/names-model.js";
import type {
	ServiceContext,
	ServiceResponse,
} from "../../../utils/services/types.js";
import getMediaModelOptions from "../features/get-media-model-options.js";

/** Resolves a preferred model or its replacement, falling back to the default. */
const preferredMediaModel = async <Type extends MediaGenerationType>(
	context: ServiceContext,
	props: { type: Type; model?: string },
): ServiceResponse<MediaGenerationModels[Type]> => {
	const catalog = await getMediaModelOptions(context, { type: props.type });
	if (catalog.error) return catalog;

	const model =
		catalog.data.models.find((option) => namesModel(option, props.model)) ??
		catalog.data.models.find((option) => option.id === catalog.data.default);
	if (!model) {
		return {
			error: {
				type: "basic",
				status: 400,
				message: copy("server:core.ai.model.not.available"),
			},
			data: undefined,
		};
	}

	return { error: undefined, data: model };
};

export default preferredMediaModel;
