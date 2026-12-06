import { createFactory } from "hono/factory";
import { controllerSchemas } from "../../../../schemas/translations.js";
import { translationServices } from "../../../../services/index.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import { copy } from "../../../i18n/index.js";
import { Permissions } from "../../../permission/definitions.js";
import authenticate from "../../middleware/authenticate.js";
import permissions from "../../middleware/permissions.js";
import validateCsrf from "../../middleware/validate-csrf.js";
import validate from "../../middleware/validate.js";
import openApi from "../../openapi/index.js";
import formatApiResponse from "../../utils/build-response.js";
import createServiceContext from "../../utils/create-service-context.js";

const factory = createFactory();

const getStatusController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description:
			"Compare documents' latest translations with their default locale: what's missing, out of date or written by people.",
		tags: ["documents"],
		summary: "Get Translation Status",
		responses: openApi.responses({
			dataSchema: controllerSchemas.getStatus.response,
		}),
		parameters: openApi.parameters({
			params: controllerSchemas.getStatus.params,
			headers: { csrf: true },
		}),
		requestBody: openApi.requestBody(controllerSchemas.getStatus.body),
	})),
	validateCsrf(),
	authenticate(),
	permissions([Permissions.AiTranslate]),
	validate("param", controllerSchemas.getStatus.params),
	validate("json", controllerSchemas.getStatus.body),
	async (c) => {
		const { collectionKey } = c.req.valid("param");
		const body = c.req.valid("json");
		const context = createServiceContext(c);

		const result = await serviceWrapper(translationServices.getStatus, {
			transaction: false,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.translations.error.name"),
				message: copy("server:core.routes.translations.error.message"),
			},
		})(context, {
			collectionKey,
			documentIds: body.documentIds,
			user: c.get("auth"),
		});
		if (result.error) throw new LucidError(result.error);

		c.status(200);
		return c.json(formatApiResponse(c, { data: result.data }));
	},
);

export default getStatusController;
