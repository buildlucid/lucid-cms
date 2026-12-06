import { createFactory } from "hono/factory";
import { oauthClientSchemas } from "../../../../../schemas/oauth-clients.js";
import { oauthClientServices } from "../../../../../services/index.js";
import { LucidError } from "../../../../../utils/errors/index.js";
import serviceWrapper from "../../../../../utils/services/service-wrapper.js";
import { Permissions } from "../../../../permission/definitions.js";
import authenticate from "../../../middleware/authenticate.js";
import permissions from "../../../middleware/permissions.js";
import validateCsrf from "../../../middleware/validate-csrf.js";
import validate from "../../../middleware/validate.js";
import openApi from "../../../openapi/index.js";
import formatApiResponse from "../../../utils/build-response.js";
import createServiceContext from "../../../utils/create-service-context.js";

const factory = createFactory();

const updateLogoUploadSessionController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description: "Creates an upload session for an existing OAuth client logo.",
		tags: ["integrations"],
		summary: "Create OAuth Client Logo Update Session",
		responses: openApi.responses({
			dataSchema: oauthClientSchemas.createLogoUploadSession.response,
		}),
		parameters: openApi.parameters({
			headers: {
				csrf: true,
			},
			params: oauthClientSchemas.getSingle.params,
		}),
		requestBody: openApi.requestBody(
			oauthClientSchemas.createLogoUploadSession.body,
		),
	})),
	validateCsrf(),
	authenticate(),
	permissions([Permissions.IntegrationsUpdate]),
	validate("param", oauthClientSchemas.getSingle.params),
	validate("json", oauthClientSchemas.createLogoUploadSession.body),
	async (c) => {
		const { id } = c.req.valid("param");
		const body = c.req.valid("json");
		const context = createServiceContext(c);

		const uploadRes = await serviceWrapper(
			oauthClientServices.updateLogoUploadSession,
			{
				transaction: false,
				defaultError: {
					type: "basic",
				},
			},
		)(context, {
			...body,
			id,
			userId: c.get("auth").id,
		});
		if (uploadRes.error) throw new LucidError(uploadRes.error);

		c.status(200);
		return c.json(formatApiResponse(c, { data: uploadRes.data }));
	},
);

export default updateLogoUploadSessionController;
