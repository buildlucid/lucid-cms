import { createFactory } from "hono/factory";
import {
	controllerSchemas,
	userIntegrationItemParamsSchema,
} from "../../../../../schemas/integrations.js";
import { integrationServices } from "../../../../../services/index.js";
import { LucidError } from "../../../../../utils/errors/index.js";
import serviceWrapper from "../../../../../utils/services/service-wrapper.js";
import { copy } from "../../../../i18n/index.js";
import { Permissions } from "../../../../permission/definitions.js";
import hasAccess from "../../../../permission/has-access.js";
import authenticate from "../../../middleware/authenticate.js";
import validate from "../../../middleware/validate.js";
import openApi from "../../../openapi/index.js";
import formatApiResponse from "../../../utils/build-response.js";
import createServiceContext from "../../../utils/create-service-context.js";

const factory = createFactory();

const getSingleController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description: "Returns an API key integration owned by the selected user.",
		tags: ["integrations"],
		summary: "Get User Integration",
		responses: openApi.responses({
			dataSchema: controllerSchemas.getSingle.response,
		}),
		parameters: openApi.parameters({
			params: userIntegrationItemParamsSchema,
		}),
	})),
	authenticate(),
	validate("param", userIntegrationItemParamsSchema),
	async (c) => {
		const { id, userId } = c.req.valid("param");
		const auth = c.get("auth");
		if (
			!hasAccess({
				user: auth,
				resourceOwnerId: userId,
				optionalPermissions: [Permissions.UsersRead, Permissions.UsersUpdate],
			})
		) {
			throw new LucidError({ type: "authorization", status: 403 });
		}
		const context = createServiceContext(c);

		const getSingleRes = await serviceWrapper(integrationServices.getSingle, {
			transaction: false,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.integrations.fetch.error.name"),
				message: copy("server:core.routes.integrations.fetch.error.message"),
			},
		})(context, {
			id,
			userId,
		});
		if (getSingleRes.error) throw new LucidError(getSingleRes.error);

		c.status(200);
		return c.json(
			formatApiResponse(c, {
				data: getSingleRes.data,
			}),
		);
	},
);

export default getSingleController;
