import z from "zod";
import type { TextGenerationModelCatalog } from "../../../../types/response.js";
import type { ServiceFn } from "../../../../utils/services/types.js";
import { copy } from "../../../i18n/index.js";
import { getLucidRemoteClient } from "../../client.js";
import { lucidRemotePaths } from "../../constants.js";
import { textGenerationModelCatalogSchema } from "../../schema/ai.js";

/** Fetches the connected organisation's text model catalogue. */
const getTextModels: ServiceFn<
	[{ accessToken: string }],
	TextGenerationModelCatalog
> = async (context, input) => {
	const result = await getLucidRemoteClient(context).request<unknown>(
		`${lucidRemotePaths.getModels}?feature=text`,
		{
			method: "GET",
			retries: 0,
			accessToken: input.accessToken,
		},
	);
	if (result.error) return result;

	const parsed = z
		.object({ data: textGenerationModelCatalogSchema })
		.safeParse(result.data.json);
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

	return { data: parsed.data.data, error: undefined };
};

export default getTextModels;
