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

const deleteSingleController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description: "Delete a single media folder.",
		tags: ["media-folders"],
		summary: "Delete Media Folder",
		responses: openApi.responses(),
		parameters: openApi.parameters({
			params: controllerSchemas.deleteSingle.params,
			headers: {
				csrf: true,
			},
		}),
	})),
	validateCsrf(),
	authenticate(),
	permissions([Permissions.MediaDelete]),
	validate("param", controllerSchemas.deleteSingle.params),
	async (c) => {
		const { id } = c.req.valid("param");
		const context = createServiceContext(c);

		const deleteSingleMediaFolder = await serviceWrapper(
			mediaFolderServices.deleteSingle,
			{
				transaction: true,
				defaultError: {
					type: "basic",
					name: copy("server:core.routes.media.folders.delete.error.name"),
					message: copy(
						"server:core.routes.media.folders.delete.error.message",
					),
				},
			},
		)(context, {
			id: Number.parseInt(id, 10),
		});
		if (deleteSingleMediaFolder.error)
			throw new LucidError(deleteSingleMediaFolder.error);

		c.status(204);
		return c.body(null);
	},
);

export default deleteSingleController;
