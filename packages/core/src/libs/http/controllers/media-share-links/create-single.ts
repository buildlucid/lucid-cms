import { createFactory } from "hono/factory";
import { controllerSchemas } from "../../../../schemas/media-share-links.js";
import { mediaShareLinkServices } from "../../../../services/index.js";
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
		description: "Create a media share link for a media item.",
		tags: ["media-share-links"],
		summary: "Create Media Share Link",
		responses: openApi.responses({
			status: 201,
			dataSchema: controllerSchemas.createSingle.response,
		}),
		parameters: openApi.parameters({
			params: controllerSchemas.createSingle.params,
			headers: { csrf: true },
		}),
		requestBody: openApi.requestBody(controllerSchemas.createSingle.body),
	})),
	validateCsrf(),
	authenticate(),
	permissions([Permissions.MediaCreate]),
	validate("param", controllerSchemas.createSingle.params),
	validate("json", controllerSchemas.createSingle.body),
	async (c) => {
		const { id } = c.req.valid("param");
		const body = c.req.valid("json");
		const context = createServiceContext(c);

		const linkRes = await serviceWrapper(mediaShareLinkServices.createSingle, {
			transaction: true,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.media.share.links.create.error.name"),
				message: copy(
					"server:core.routes.media.share.links.create.error.message",
				),
			},
		})(context, {
			mediaId: Number.parseInt(id, 10),
			name: body.name,
			description: body.description,
			password: body.password,
			expiresAt: body.expiresAt,
			userId: c.get("auth").id,
		});
		if (linkRes.error) throw new LucidError(linkRes.error);

		c.status(201);
		return c.json(
			formatApiResponse(c, {
				data: linkRes.data,
			}),
		);
	},
);

export default createSingleController;
