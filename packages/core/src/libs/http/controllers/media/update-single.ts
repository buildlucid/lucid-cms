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

const updateSingleController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description:
			"Updates a media item's details and translations, or replaces its file with a new upload.",
		tags: ["media"],
		summary: "Update Media",
		responses: openApi.responses(),
		parameters: openApi.parameters({
			params: controllerSchemas.updateSingle.params,
			headers: {
				csrf: true,
			},
		}),
		requestBody: openApi.requestBody(controllerSchemas.updateSingle.body),
	})),
	validateCsrf(),
	authenticate(),
	permissions([Permissions.MediaUpdate]),
	validate("param", controllerSchemas.updateSingle.params),
	validate("json", controllerSchemas.updateSingle.body),
	async (c) => {
		const { id } = c.req.valid("param");
		const body = c.req.valid("json");
		const context = createServiceContext(c);

		const updateMedia = await serviceWrapper(mediaServices.updateSingle, {
			transaction: true,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.media.update.error.name"),
				message: copy("server:core.routes.media.update.error.message"),
			},
		})(context, {
			id: Number.parseInt(id, 10),
			fileName: body.fileName,
			key: body.key,
			public: body.public,
			folderId: body.folderId,
			title: body.title,
			alt: body.alt,
			description: body.description,
			summary: body.summary,
			transcript: body.transcript,
			width: body.width,
			height: body.height,
			duration: body.duration,
			focalPoint: body.focalPoint,
			blurHash: body.blurHash,
			averageColor: body.averageColor,
			base64: body.base64,
			isDark: body.isDark,
			isLight: body.isLight,
			isDeleted: body.isDeleted,
			posterId: body.posterId,
			crop: body.crop,
			origin: body.origin,
			aiGenerationRequestId: body.aiGenerationRequestId,
			actor: { type: "user", user: c.get("auth") },
			userId: c.get("auth").id,
		});
		if (updateMedia.error) throw new LucidError(updateMedia.error);

		c.status(204);
		return c.body(null);
	},
);

export default updateSingleController;
