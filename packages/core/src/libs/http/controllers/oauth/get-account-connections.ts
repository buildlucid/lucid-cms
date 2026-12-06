import { createFactory } from "hono/factory";
import z from "zod";
import { oauthConnectionResponseSchema } from "../../../../schemas/oauth.js";
import { oauthServices } from "../../../../services/index.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import authenticate from "../../middleware/authenticate.js";
import openApi from "../../openapi/index.js";
import formatApiResponse from "../../utils/build-response.js";
import createServiceContext from "../../utils/create-service-context.js";

const factory = createFactory();

const getAccountConnectionsController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description: "Returns OAuth connections owned by the authenticated user.",
		tags: ["oauth-connections"],
		summary: "Get Account OAuth Connections",
		responses: openApi.responses({
			dataSchema: z.array(oauthConnectionResponseSchema),
		}),
	})),
	authenticate(),
	async (c) => {
		const context = createServiceContext(c);
		const result = await serviceWrapper(oauthServices.getConnections, {
			transaction: false,
			defaultError: { type: "basic" },
		})(context, {
			principalType: "user",
			userId: c.get("auth").id,
		});
		if (result.error) throw new LucidError(result.error);

		return c.json(formatApiResponse(c, { data: result.data }));
	},
);

export default getAccountConnectionsController;
