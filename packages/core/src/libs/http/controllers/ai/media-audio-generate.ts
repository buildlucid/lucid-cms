import { createFactory } from "hono/factory";
import constants from "../../../../constants/constants.js";
import {
	controllerSchemas,
	type MediaAudioGenerateBody,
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

const mediaAudioGenerateController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description:
			"Speak a script with Lucid AI text to speech. Poll the generation with the returned requestId until the audio is ready.",
		tags: ["ai"],
		summary: "Generate Media Audio",
		responses: openApi.responses({
			status: 202,
			dataSchema: controllerSchemas.mediaAudioGenerate.response,
		}),
		requestBody: openApi.requestBody(controllerSchemas.mediaAudioGenerate.body),
		parameters: openApi.parameters({
			headers: {
				csrf: true,
				idempotencyKey: true,
			},
		}),
	})),
	validateCsrf(),
	authenticate(),
	permissions([Permissions.AiGenerateAudio]),
	validate("json", controllerSchemas.mediaAudioGenerate.body),
	async (c) => {
		const body = c.req.valid("json") as MediaAudioGenerateBody;
		const context = createServiceContext(c);

		const generateRes = await serviceWrapper(aiServices.mediaAudioGenerate, {
			transaction: false,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.ai.generate.error.name"),
				message: copy("server:core.routes.ai.generate.error.message"),
			},
		})(context, {
			sessionId: body.sessionId,
			script: body.script,
			instructions: body.instructions,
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

export default mediaAudioGenerateController;
