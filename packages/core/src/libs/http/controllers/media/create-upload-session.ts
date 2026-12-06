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
import formatApiResponse from "../../utils/build-response.js";
import createServiceContext from "../../utils/create-service-context.js";

const factory = createFactory();

const createUploadSessionController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description: "Create an upload session for a single media item.",
		tags: ["media"],
		summary: "Create Upload Session",
		responses: openApi.responses({
			dataSchema: controllerSchemas.createUploadSession.response,
		}),
		parameters: openApi.parameters({
			headers: {
				csrf: true,
			},
		}),
		requestBody: openApi.requestBody(
			controllerSchemas.createUploadSession.body,
		),
	})),
	validateCsrf(),
	authenticate(),
	permissions([Permissions.MediaCreate, Permissions.MediaUpdate]),
	validate("json", controllerSchemas.createUploadSession.body),
	async (c) => {
		const body = c.req.valid("json");
		const context = createServiceContext(c);

		const uploadSession = await serviceWrapper(
			mediaServices.createUploadSession,
			{
				transaction: false,
				defaultError: {
					type: "basic",
					name: copy("server:core.routes.media.upload.session.error.name"),
					message: copy(
						"server:core.routes.media.upload.session.error.message",
					),
				},
			},
		)(context, {
			fileName: body.fileName,
			mimeType: body.mimeType,
			size: body.size,
			public: body.public,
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

export default createUploadSessionController;
