import { createFactory } from "hono/factory";
import z from "zod";
import { oauthConnectionResponseSchema } from "../../../../schemas/oauth.js";
import { oauthServices } from "../../../../services/index.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import { Permissions } from "../../../permission/definitions.js";
import authenticate from "../../middleware/authenticate.js";
import permissions from "../../middleware/permissions.js";
import openApi from "../../openapi/index.js";
import formatApiResponse from "../../utils/build-response.js";
import createServiceContext from "../../utils/create-service-context.js";

const factory = createFactory();

const getSystemConnectionsController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description: "Returns system-scoped OAuth integration connections.",
		tags: ["oauth-connections"],
		summary: "Get System OAuth Connections",
		responses: openApi.responses({
			dataSchema: z.array(oauthConnectionResponseSchema),
		}),
	})),
	authenticate(),
	permissions(Permissions.IntegrationsRead),
	async (c) => {
		const context = createServiceContext(c);
		const result = await serviceWrapper(oauthServices.getConnections, {
			transaction: false,
			defaultError: { type: "basic" },
		})(context, {
			principalType: "system",
		});
		if (result.error) throw new LucidError(result.error);

		return c.json(formatApiResponse(c, { data: result.data }));
	},
);

export default getSystemConnectionsController;
