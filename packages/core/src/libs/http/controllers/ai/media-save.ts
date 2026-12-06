import { createFactory } from "hono/factory";
import { controllerSchemas } from "../../../../schemas/ai.js";
import { aiServices } from "../../../../services/index.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import { mediaGenerationPermissions } from "../../../config/ai-features.js";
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

const mediaSaveController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description:
			"Copies your finished media generation into media storage. Create or update media with the returned key before it expires.",
		tags: ["ai"],
		summary: "Save Generated Media",
		responses: openApi.responses({
			dataSchema: controllerSchemas.mediaSave.response,
		}),
		requestBody: openApi.requestBody(controllerSchemas.mediaSave.body),
		parameters: openApi.parameters({
			headers: {
				csrf: true,
			},
			params: controllerSchemas.mediaSave.params,
		}),
	})),
	validateCsrf(),
	authenticate(),
	permissions({ some: mediaGenerationPermissions }),
	permissions({ some: [Permissions.MediaCreate, Permissions.MediaUpdate] }),
	validate("param", controllerSchemas.mediaSave.params),
	validate("json", controllerSchemas.mediaSave.body),
	async (c) => {
		const params = c.req.valid("param");
		const body = c.req.valid("json");
		const context = createServiceContext(c);

		const saved = await serviceWrapper(aiServices.mediaSave, {
			transaction: false,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.ai.generate.error.name"),
				message: copy("server:core.routes.ai.generate.error.message"),
			},
		})(context, {
			requestId: params.id,
			public: body.public,
			userId: c.get("auth").id,
			signal: c.req.raw.signal,
		});
		if (saved.error) throw new LucidError(saved.error);

		c.status(200);
		return c.json(formatApiResponse(c, { data: saved.data }));
	},
);

export default mediaSaveController;
