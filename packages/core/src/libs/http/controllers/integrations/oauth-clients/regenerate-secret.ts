import { createFactory } from "hono/factory";
import { oauthClientSchemas } from "../../../../../schemas/oauth-clients.js";
import { oauthClientServices } from "../../../../../services/index.js";
import { LucidError } from "../../../../../utils/errors/index.js";
import serviceWrapper from "../../../../../utils/services/service-wrapper.js";
import { copy } from "../../../../i18n/index.js";
import { Permissions } from "../../../../permission/definitions.js";
import authenticate from "../../../middleware/authenticate.js";
import permissions from "../../../middleware/permissions.js";
import validateCsrf from "../../../middleware/validate-csrf.js";
import validate from "../../../middleware/validate.js";
import openApi from "../../../openapi/index.js";
import formatApiResponse from "../../../utils/build-response.js";
import createServiceContext from "../../../utils/create-service-context.js";

const factory = createFactory();

const regenerateSecretController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description: "Regenerates a confidential OAuth client's secret.",
		tags: ["integrations"],
		summary: "Regenerate OAuth Client Secret",
		responses: openApi.responses({
			dataSchema: oauthClientSchemas.regenerateSecret.response,
		}),
		parameters: openApi.parameters({
			headers: {
				csrf: true,
			},
			params: oauthClientSchemas.regenerateSecret.params,
		}),
	})),
	validateCsrf(),
	authenticate(),
	permissions([Permissions.IntegrationsRegenerate]),
	validate("param", oauthClientSchemas.regenerateSecret.params),
	async (c) => {
		const { id } = c.req.valid("param");
		const context = createServiceContext(c);

		const regenerateRes = await serviceWrapper(
			oauthClientServices.regenerateSecret,
			{
				transaction: true,
				defaultError: {
					type: "basic",
					name: copy("server:core.routes.integrations.update.error.name"),
					message: copy("server:core.routes.integrations.update.error.message"),
				},
			},
		)(context, { id });
		if (regenerateRes.error) throw new LucidError(regenerateRes.error);

		c.status(200);
		return c.json(formatApiResponse(c, { data: regenerateRes.data }));
	},
);

export default regenerateSecretController;
