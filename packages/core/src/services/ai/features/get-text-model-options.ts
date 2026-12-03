import constants from "../../../constants/constants.js";
import cacheKeys from "../../../libs/kv/cache-keys.js";
import { textGenerationModelCatalogSchema } from "../../../libs/lucid-remote/schema/ai.js";
import getTextModels from "../../../libs/lucid-remote/services/get-text-models/index.js";
import type { TextGenerationModelCatalog } from "../../../types/response.js";
import type { ServiceFn } from "../../../utils/services/types.js";
import handleRemoteError from "../../connection/helpers/handle-remote-error.js";
import getAccessToken from "../../connection/token-manager.js";
import checkFeatureEnabled from "../checks/check-feature-enabled.js";

/** Returns allowed text models in organisation order, with their default. Cached briefly for pickers. */
const getTextModelOptions: ServiceFn<[], TextGenerationModelCatalog> = async (
	context,
) => {
	const featureEnabledRes = await checkFeatureEnabled(context, {
		feature: "customGeneration",
	});
	if (featureEnabledRes.error) return featureEnabledRes;

	const key = cacheKeys.ai.textModels;
	const cached = textGenerationModelCatalogSchema.safeParse(
		await context.kv.get(context, { key }),
	);
	if (cached.success) return { data: cached.data, error: undefined };

	const token = await getAccessToken(context, {});
	if (token.error) return token;
	const catalog = await getTextModels(context, {
		accessToken: token.data.accessToken,
	});
	if (catalog.error) {
		await handleRemoteError(context, catalog.error, token.data.grantEncrypted);
		return catalog;
	}

	await context.kv.set(context, {
		key,
		value: catalog.data,
		ttlSeconds: constants.customGeneration.modelCatalogTtlSeconds,
	});

	return catalog;
};

export default getTextModelOptions;
