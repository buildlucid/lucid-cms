import { createFactory } from "hono/factory";
import { controllerSchemas } from "../../../../schemas/media.js";
import { mediaServices } from "../../../../services/index.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import { copy } from "../../../i18n/index.js";
import { Permissions } from "../../../permission/definitions.js";
import authenticate from "../../middleware/authenticate.js";
import permissions from "../../middleware/permissions.js";
import validateCsrf from "../../middleware/validate-csrf.js";
import validate from "../../middleware/validate.js";
import openApi from "../../openapi/index.js";
import createServiceContext from "../../utils/create-service-context.js";

const factory = createFactory();

const moveFolderController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description: "Move a single media entry to a new folder.",
		tags: ["media"],
		summary: "Move Media",
		responses: openApi.responses(),
		parameters: openApi.parameters({
			params: controllerSchemas.moveFolder.params,
			headers: {
				csrf: true,
			},
		}),
		requestBody: openApi.requestBody(controllerSchemas.moveFolder.body),
	})),
	validateCsrf(),
	authenticate(),
	permissions([Permissions.MediaUpdate]),
	validate("param", controllerSchemas.moveFolder.params),
	validate("json", controllerSchemas.moveFolder.body),
	async (c) => {
		const { id } = c.req.valid("param");
		const body = c.req.valid("json");
		const context = createServiceContext(c);

		const updateMedia = await serviceWrapper(mediaServices.moveFolder, {
			transaction: true,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.media.update.error.name"),
				message: copy("server:core.routes.media.update.error.message"),
			},
		})(context, {
			id: Number.parseInt(id, 10),
			folderId: body.folderId,
			actor: { type: "user", user: c.get("auth") },
			userId: c.get("auth").id,
		});
		if (updateMedia.error) throw new LucidError(updateMedia.error);

		c.status(204);
		return c.body(null);
	},
);

export default moveFolderController;
