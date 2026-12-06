import { createFactory } from "hono/factory";
import { controllerSchemas } from "../../../../schemas/media-share-links.js";
import { mediaShareLinkServices } from "../../../../services/index.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import { copy } from "../../../i18n/index.js";
import authenticate from "../../middleware/authenticate.js";
import validate from "../../middleware/validate.js";
import openApi from "../../openapi/index.js";
import formatApiResponse from "../../utils/build-response.js";
import createServiceContext from "../../utils/create-service-context.js";

const factory = createFactory();

const getSingleController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description: "Get a single media share link for a media item.",
		tags: ["media-share-links"],
		summary: "Get Media Share Link",
		responses: openApi.responses({
			dataSchema: controllerSchemas.getSingle.response,
		}),
		parameters: openApi.parameters({
			params: controllerSchemas.getSingle.params,
		}),
	})),
	authenticate(),
	validate("param", controllerSchemas.getSingle.params),
	async (c) => {
		const { id, linkId } = c.req.valid("param");
		const context = createServiceContext(c);

		const linksRes = await serviceWrapper(mediaShareLinkServices.getSingle, {
			transaction: false,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.media.share.links.fetch.error.name"),
				message: copy(
					"server:core.routes.media.share.links.fetch.error.message",
				),
			},
		})(context, {
			mediaId: Number.parseInt(id, 10),
			linkId: Number.parseInt(linkId, 10),
		});
		if (linksRes.error) throw new LucidError(linksRes.error);

		c.status(200);
		return c.json(
			formatApiResponse(c, {
				data: linksRes.data,
			}),
		);
	},
);

export default getSingleController;
