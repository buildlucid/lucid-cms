import { createFactory } from "hono/factory";
import { controllerSchemas } from "../../../../schemas/transfer.js";
import { transferServices } from "../../../../services/index.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import { copy } from "../../../i18n/index.js";
import authenticate from "../../middleware/authenticate.js";
import validateCsrf from "../../middleware/validate-csrf.js";
import validate from "../../middleware/validate.js";
import openApi from "../../openapi/index.js";
import formatApiResponse from "../../utils/build-response.js";
import createServiceContext from "../../utils/create-service-context.js";

const factory = createFactory();

const exportFileController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description:
			"Builds an export file from records you can read, with the media they link to. Bundled files are left to the client.",
		tags: ["transfer"],
		summary: "Export",
		responses: openApi.responses({
			dataSchema: controllerSchemas.exportFile.response,
		}),
		parameters: openApi.parameters({
			headers: {
				csrf: true,
			},
		}),
		requestBody: openApi.requestBody(controllerSchemas.exportFile.body),
	})),
	validateCsrf(),
	authenticate(),
	validate("json", controllerSchemas.exportFile.body),
	async (c) => {
		const body = c.req.valid("json");
		const context = createServiceContext(c);

		const fileRes = await serviceWrapper(transferServices.exportFile, {
			transaction: false,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.transfer.export.error.name"),
				message: copy("server:core.routes.transfer.export.error.message"),
			},
		})(context, {
			actor: { type: "user", userId: c.get("auth").id },
			select: body.select,
			linked: body.linked ?? false,
		});
		if (fileRes.error) throw new LucidError(fileRes.error);

		c.status(200);
		return c.json(formatApiResponse(c, { data: fileRes.data }));
	},
);

export default exportFileController;
