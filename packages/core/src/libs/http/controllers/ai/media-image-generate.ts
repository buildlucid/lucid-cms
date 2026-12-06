import { createFactory } from "hono/factory";
import constants from "../../../../constants/constants.js";
import {
	controllerSchemas,
	type MediaImageGenerateBody,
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

const mediaImageGenerateController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description:
			"Generate or edit an image with Lucid AI. Poll the generation with the returned requestId until the image is ready.",
		tags: ["ai"],
		summary: "Generate Media Image",
		responses: openApi.responses({
			status: 202,
			dataSchema: controllerSchemas.mediaImageGenerate.response,
		}),
		requestBody: openApi.requestBody(controllerSchemas.mediaImageGenerate.body),
		parameters: openApi.parameters({
			headers: {
				csrf: true,
				idempotencyKey: true,
			},
		}),
	})),
	validateCsrf(),
	authenticate(),
	permissions([Permissions.AiGenerateImages]),
	validate("json", controllerSchemas.mediaImageGenerate.body),
	async (c) => {
		const body = c.req.valid("json") as MediaImageGenerateBody;
		const context = createServiceContext(c);

		const generateRes = await serviceWrapper(aiServices.mediaImageGenerate, {
			transaction: false,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.ai.generate.error.name"),
				message: copy("server:core.routes.ai.generate.error.message"),
			},
		})(context, {
			sessionId: body.sessionId,
			prompt: body.prompt,
			guidance: body.guidance,
			previousPrompts: body.previousPrompts,
			image: body.image,
			generation: body.generation,
			idempotencyKey: c.req.header(constants.headers.idempotencyKey),
			userId: c.get("auth").id,
		});
		if (generateRes.error) throw new LucidError(generateRes.error);

		c.status(202);
		return c.json(
			formatApiResponse(c, {
				data: generateRes.data,
			}),
		);
	},
);

export default mediaImageGenerateController;
