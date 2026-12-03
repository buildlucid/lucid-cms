import constants from "../../../constants/constants.js";
import { copy } from "../../../libs/i18n/index.js";
import logger from "../../../libs/logger/index.js";
import type {
	MediaGenerationModelCatalog,
	MediaGenerationType,
} from "../../../types/response.js";
import namesModel from "../../../utils/helpers/names-model.js";
import type {
	ServiceContext,
	ServiceResponse,
} from "../../../utils/services/types.js";
import checkFeatureEnabled from "../checks/check-feature-enabled.js";
import getMediaModelCatalog from "../helpers/get-media-model-catalog.js";

/**
 * Filters the catalogue and resolves its default. Retired IDs match their replacements.
 * @remarks Uses the full catalogue if no configured model matches. Tries the configured default,
 * configured available models, Lucid's default, then the first offered model.
 */
const getMediaModelOptions = async <Type extends MediaGenerationType>(
	context: ServiceContext,
	props: { type: Type },
): ServiceResponse<MediaGenerationModelCatalog<Type>> => {
	const featureEnabledRes = await checkFeatureEnabled(context, {
		feature: `${props.type}Generation`,
	});
	if (featureEnabledRes.error) return featureEnabledRes;

	const catalog = await getMediaModelCatalog(context, { type: props.type });
	if (catalog.error) return catalog;

	const options = context.config.ai.mediaGeneration[props.type].models;
	const configured = catalog.data.models.filter((model) =>
		options.available?.some((modelId) => namesModel(model, modelId)),
	);
	if (options.available?.length && configured.length === 0) {
		logger.warn({
			message: `ai.mediaGeneration.${props.type}.models.available matches none of the ${props.type} models the Lucid service offers. Every offered model is used instead.`,
			scope: constants.logScopes.ai,
		});
	}
	const models = configured.length > 0 ? configured : catalog.data.models;
	const preferred = [
		options.default,
		...(options.available ?? []),
		catalog.data.default,
	]
		.map((modelId) => models.find((model) => namesModel(model, modelId)))
		.find((model) => model !== undefined);
	const defaultModel = (preferred ?? models[0])?.id;
	if (!defaultModel) {
		return {
			error: {
				type: "basic",
				status: 503,
				name: copy("server:core.ai.config.feature.disabled.name"),
				message: copy("server:core.ai.models.not.configured", {
					data: { type: props.type },
				}),
			},
			data: undefined,
		};
	}

	return { error: undefined, data: { default: defaultModel, models } };
};

export default getMediaModelOptions;
