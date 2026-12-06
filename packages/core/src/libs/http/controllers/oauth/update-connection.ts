import { createFactory } from "hono/factory";
import {
	oauthConnectionResponseSchema,
	oauthSchemas,
} from "../../../../schemas/oauth.js";
import { oauthServices, userServices } from "../../../../services/index.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import { Permissions } from "../../../permission/definitions.js";
import { canManageOAuthConnection } from "../../../permission/oauth-connections.js";
import authenticate from "../../middleware/authenticate.js";
import validateCsrf from "../../middleware/validate-csrf.js";
import validate from "../../middleware/validate.js";
import openApi from "../../openapi/index.js";
import formatApiResponse from "../../utils/build-response.js";
import createServiceContext from "../../utils/create-service-context.js";

const factory = createFactory();

const updateConnectionController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description: "Updates the private name of an OAuth connection.",
		tags: ["oauth-connections"],
		summary: "Update OAuth Connection",
		responses: openApi.responses({
			dataSchema: oauthConnectionResponseSchema,
		}),
		parameters: openApi.parameters({
			headers: { csrf: true },
			params: oauthSchemas.updateConnection.params,
		}),
		requestBody: openApi.requestBody(oauthSchemas.updateConnection.body),
	})),
	validateCsrf(),
	authenticate(),
	validate("param", oauthSchemas.updateConnection.params),
	validate("json", oauthSchemas.updateConnection.body),
	async (c) => {
		const { id, userId } = c.req.valid("param");
		const { name } = c.req.valid("json");
		const context = createServiceContext(c);

		const current = await serviceWrapper(oauthServices.getConnection, {
			transaction: false,
			defaultError: { type: "basic" },
		})(context, { id });
		if (current.error) throw new LucidError(current.error);

		if (
			userId !== undefined &&
			(current.data.principalType !== "user" || current.data.userId !== userId)
		) {
			throw new LucidError({ type: "basic", status: 404 });
		}
		if (
			!canManageOAuthConnection({
				connection: current.data,
				auth: c.get("auth"),
				systemPermission: Permissions.IntegrationsUpdate,
			})
		) {
			throw new LucidError({ type: "authorization", status: 403 });
		}
		if (current.data.principalType === "user" && current.data.userId !== null) {
			const userAccessRes = await userServices.checks.checkUserAccess(context, {
				auth: c.get("auth"),
				id: current.data.userId,
			});
			if (userAccessRes.error) throw new LucidError(userAccessRes.error);
		}

		const result = await serviceWrapper(oauthServices.updateConnection, {
			transaction: true,
			defaultError: { type: "basic" },
		})(context, { id, name });
		if (result.error) throw new LucidError(result.error);

		return c.json(formatApiResponse(c, { data: result.data }));
	},
);

export default updateConnectionController;
