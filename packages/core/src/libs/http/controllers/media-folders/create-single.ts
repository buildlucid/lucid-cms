import { createFactory } from "hono/factory";
import { controllerSchemas } from "../../../../schemas/media-folders.js";
import { mediaFolderServices } from "../../../../services/index.js";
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

const createSingleController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description: "Creates a single media folder.",
		tags: ["media-folders"],
		summary: "Create Media Folder",
		responses: openApi.responses(),
		parameters: openApi.parameters({
			headers: {
				csrf: true,
			},
		}),
		requestBody: openApi.requestBody(controllerSchemas.createSingle.body),
	})),
	validateCsrf(),
	authenticate(),
	permissions([Permissions.MediaCreate]),
	validate("json", controllerSchemas.createSingle.body),
	async (c) => {
		const body = c.req.valid("json");
		const context = createServiceContext(c);

		const mediaFolderIdRes = await serviceWrapper(
			mediaFolderServices.createSingle,
			{
				transaction: true,
				defaultError: {
					type: "basic",
					name: copy("server:core.routes.media.folders.create.error.name"),
					message: copy(
						"server:core.routes.media.folders.create.error.message",
					),
				},
			},
		)(context, {
			title: body.title,
			parentFolderId: body.parentFolderId,
			userId: c.get("auth").id,
		});
		if (mediaFolderIdRes.error) throw new LucidError(mediaFolderIdRes.error);

		c.status(204);
		return c.body(null);
	},
);

export default createSingleController;
