import type {
	MediaGenerationModelCatalog,
	MediaGenerationType,
} from "../../../../types/response.js";
import isPlainObject from "../../../../utils/helpers/is-plain-object.js";
import type {
	ServiceContext,
	ServiceResponse,
} from "../../../../utils/services/types.js";
import { copy } from "../../../i18n/index.js";
import { getLucidRemoteClient } from "../../client.js";
import { lucidRemotePaths } from "../../constants.js";
import { mediaGenerationModelCatalogSchemas } from "../../schema/ai.js";

/** Reads a media type's model catalogue from the connected Lucid service. */
const getMediaModels = async <Type extends MediaGenerationType>(
	context: ServiceContext,
	input: { accessToken: string; type: Type },
): ServiceResponse<MediaGenerationModelCatalog<Type>> => {
	const result = await getLucidRemoteClient(context).request<unknown>(
		`${lucidRemotePaths.getModels}?feature=${input.type}`,
		{
			method: "GET",
			retries: 0,
			accessToken: input.accessToken,
		},
	);
	if (result.error) return result;

	const parsed = mediaGenerationModelCatalogSchemas[input.type].safeParse(
		isPlainObject(result.data.json) ? result.data.json.data : undefined,
	);
	if (!parsed.success) {
		return {
			data: undefined,
			error: {
				type: "basic",
				status: 502,
				message: copy("server:core.ai.models.unavailable"),
			},
		};
	}

	return { data: parsed.data, error: undefined };
};

export default getMediaModels;
