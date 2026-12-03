import { copy } from "../../../libs/i18n/index.js";
import type { MediaGenerationType } from "../../../types/response.js";
import namesModel from "../../../utils/helpers/names-model.js";
import type { ServiceFn } from "../../../utils/services/types.js";
import getMediaModelOptions from "../features/get-media-model-options.js";

/** Resolves the configured or default model, including replacements for retired IDs. */
const resolveMediaModel: ServiceFn<
	[{ type: MediaGenerationType; modelId?: string | null }],
	string
> = async (context, props) => {
	const options = await getMediaModelOptions(context, { type: props.type });
	if (options.error) return options;

	if (!props.modelId) return { error: undefined, data: options.data.default };

	const model = options.data.models.find((model) =>
		namesModel(model, props.modelId),
	);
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

	return { error: undefined, data: model.id };
};

export default resolveMediaModel;
