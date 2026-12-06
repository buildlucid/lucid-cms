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

const createSingleController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description: "Creates a single media item.",
		tags: ["media"],
		summary: "Create Media",
		responses: openApi.responses({
			status: 201,
			dataSchema: controllerSchemas.createSingle.response,
		}),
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

		const mediaRes = await serviceWrapper(mediaServices.createSingle, {
			transaction: true,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.media.create.error.name"),
				message: copy("server:core.routes.media.create.error.message"),
			},
		})(context, {
			key: body.key,
			fileName: body.fileName,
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
			folderId: body.folderId,
			posterId: body.posterId,
			crop: body.crop,
			origin: body.origin,
			aiGenerationRequestId: body.aiGenerationRequestId,
			ownerUserId: body.owned ? c.get("auth").id : null,
			actor: { type: "user", user: c.get("auth") },
			userId: c.get("auth").id,
		});
		if (mediaRes.error) throw new LucidError(mediaRes.error);

		c.status(201);
		return c.json(
			formatApiResponse(c, {
				data: mediaRes.data,
			}),
		);
	},
);

export default createSingleController;
