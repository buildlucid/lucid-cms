import { createFactory } from "hono/factory";
import {
	controllerSchemas,
	type MediaAltBody,
} from "../../../../schemas/ai.js";
import { aiServices } from "../../../../services/index.js";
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

const mediaAltGenerateController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description: "Generate alt text for media using Lucid AI.",
		tags: ["ai"],
		summary: "Generate Media Alt Text",
		responses: openApi.responses({
			dataSchema: controllerSchemas.mediaAlt.response,
		}),
		requestBody: openApi.requestBody(controllerSchemas.mediaAlt.body),
		parameters: openApi.parameters({
			headers: {
				csrf: true,
			},
		}),
	})),
	validateCsrf(),
	authenticate(),
	permissions([Permissions.AiGenerateAltText]),
	validate("json", controllerSchemas.mediaAlt.body),
	async (c) => {
		const body = c.req.valid("json") as MediaAltBody;
		const context = createServiceContext(c);

		const generateRes = await serviceWrapper(aiServices.mediaAltGenerate, {
			transaction: false,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.ai.generate.error.name"),
				message: copy("server:core.routes.ai.generate.error.message"),
			},
		})(context, {
			sessionId: body.sessionId,
			instructions: body.instructions,
			previousResponses: body.previousResponses,
			image: body.image,
			media: body.media,
			locale: body.locale,
			userId: c.get("auth").id,
		});
		if (generateRes.error) throw new LucidError(generateRes.error);

		c.status(200);
		return c.json(
			formatApiResponse(c, {
				data: generateRes.data,
			}),
		);
	},
);

export default mediaAltGenerateController;
