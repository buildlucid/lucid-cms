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

const deleteBatchController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description: "Delete a batch of media items and folders by their IDs",
		tags: ["media"],
		summary: "Delete Media Batch",
		responses: openApi.responses(),
		parameters: openApi.parameters({
			params: controllerSchemas.deleteBatch.params,
			headers: {
				csrf: true,
			},
		}),
	})),
	validateCsrf(),
	authenticate(),
	permissions([Permissions.MediaDelete]),
	validate("json", controllerSchemas.deleteBatch.body),
	async (c) => {
		const { folderIds, mediaIds, recursiveMedia } = c.req.valid("json");
		const context = createServiceContext(c);

		const deleteBatch = await serviceWrapper(mediaServices.deleteBatch, {
			transaction: true,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.media.delete.batch.error.name"),
				message: copy("server:core.routes.media.delete.batch.error.message"),
			},
		})(context, {
			folderIds,
			mediaIds,
			recursiveMedia,
			actor: { type: "user", user: c.get("auth") },
			userId: c.get("auth").id,
		});
		if (deleteBatch.error) throw new LucidError(deleteBatch.error);

		c.status(204);
		return c.body(null);
	},
);

export default deleteBatchController;
