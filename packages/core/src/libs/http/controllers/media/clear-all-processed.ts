import { createFactory } from "hono/factory";
import { processedImageServices } from "../../../../services/index.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import { copy } from "../../../i18n/index.js";
import { Permissions } from "../../../permission/definitions.js";
import authenticate from "../../middleware/authenticate.js";
import permissions from "../../middleware/permissions.js";
import validateCsrf from "../../middleware/validate-csrf.js";
import openApi from "../../openapi/index.js";
import createServiceContext from "../../utils/create-service-context.js";

const factory = createFactory();

const clearAllProcessedController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description:
			"Clears the processed images of every media item, so they're made again when next requested.",
		tags: ["media"],
		summary: "Clear Every Processed Image",
		responses: openApi.responses(),
		parameters: openApi.parameters({
			headers: {
				csrf: true,
			},
		}),
	})),
	validateCsrf(),
	authenticate(),
	permissions([Permissions.MediaUpdate]),
	async (c) => {
		const context = createServiceContext(c);

		const clearProcessed = await serviceWrapper(
			processedImageServices.clearAll,
			{
				transaction: true,
				defaultError: {
					type: "basic",
					name: copy("server:core.routes.media.clear.processed.error.name"),
					message: copy(
						"server:core.routes.media.clear.processed.error.message",
					),
				},
			},
		)(context);
		if (clearProcessed.error) throw new LucidError(clearProcessed.error);

		c.status(204);
		return c.body(null);
	},
);

export default clearAllProcessedController;
