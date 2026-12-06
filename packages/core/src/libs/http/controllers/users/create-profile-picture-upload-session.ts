import { createFactory } from "hono/factory";
import { controllerSchemas } from "../../../../schemas/users.js";
import { accountServices } from "../../../../services/index.js";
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

const createProfilePictureUploadSessionController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description: "Create an upload session for a user's profile picture.",
		tags: ["users"],
		summary: "Create User Profile Picture Upload Session",
		responses: openApi.responses({
			dataSchema: controllerSchemas.createProfilePictureUploadSession.response,
		}),
		parameters: openApi.parameters({
			headers: {
				csrf: true,
			},
			params: controllerSchemas.createProfilePictureUploadSession.params,
		}),
		requestBody: openApi.requestBody(
			controllerSchemas.createProfilePictureUploadSession.body,
		),
	})),
	validateCsrf(),
	authenticate(),
	permissions([Permissions.UsersUpdate]),
	validate("param", controllerSchemas.createProfilePictureUploadSession.params),
	validate("json", controllerSchemas.createProfilePictureUploadSession.body),
	async (c) => {
		const body = c.req.valid("json");
		const context = createServiceContext(c);

		const uploadSession = await serviceWrapper(
			accountServices.createProfilePictureUploadSession,
			{
				transaction: false,
				defaultError: {
					type: "basic",
					name: copy(
						"server:core.routes.user.profile.picture.upload.session.error.message",
					),
					message: copy(
						"server:core.routes.user.profile.picture.upload.session.error.message",
					),
				},
			},
		)(context, {
			fileName: body.fileName,
			mimeType: body.mimeType,
			size: body.size,
			userId: c.get("auth").id,
		});
		if (uploadSession.error) throw new LucidError(uploadSession.error);

		c.status(200);
		return c.json(
			formatApiResponse(c, {
				data: uploadSession.data,
			}),
		);
	},
);

export default createProfilePictureUploadSessionController;
