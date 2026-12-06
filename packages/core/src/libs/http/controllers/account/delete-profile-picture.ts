import { createFactory } from "hono/factory";
import { accountServices } from "../../../../services/index.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import { copy } from "../../../i18n/index.js";
import authenticate from "../../middleware/authenticate.js";
import validateCsrf from "../../middleware/validate-csrf.js";
import openApi from "../../openapi/index.js";
import createServiceContext from "../../utils/create-service-context.js";

const factory = createFactory();

const deleteProfilePictureController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description: "Delete the authenticated user's profile picture.",
		tags: ["account"],
		summary: "Delete Profile Picture",
		responses: openApi.responses(),
		parameters: openApi.parameters({
			headers: {
				csrf: true,
			},
		}),
	})),
	validateCsrf(),
	authenticate(),
	async (c) => {
		const context = createServiceContext(c);

		const deleteProfilePicture = await serviceWrapper(
			accountServices.deleteProfilePicture,
			{
				transaction: true,
				defaultError: {
					type: "basic",
					name: copy("server:core.routes.profile.picture.delete.error.name"),
					message: copy(
						"server:core.routes.profile.picture.delete.error.message",
					),
				},
			},
		)(context, {
			targetUserId: c.get("auth").id,
			actorUserId: c.get("auth").id,
			allowSelf: true,
		});
		if (deleteProfilePicture.error) {
			throw new LucidError(deleteProfilePicture.error);
		}

		c.status(204);
		return c.body(null);
	},
);

export default deleteProfilePictureController;
