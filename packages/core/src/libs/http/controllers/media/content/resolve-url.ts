import { createFactory } from "hono/factory";
import { controllerSchemas } from "../../../../../schemas/media.js";
import { mediaServices } from "../../../../../services/index.js";
import { LucidError } from "../../../../../utils/errors/index.js";
import serviceWrapper from "../../../../../utils/services/service-wrapper.js";
import { copy } from "../../../../i18n/index.js";
import cacheKeys from "../../../../kv/cache-keys.js";
import { ExternalScopes } from "../../../../permission/external-scopes.js";
import cache from "../../../middleware/cache.js";
import externalAuthentication from "../../../middleware/external-authenticate.js";
import externalScopes from "../../../middleware/external-scopes.js";
import validate from "../../../middleware/validate.js";
import openApi from "../../../openapi/index.js";
import formatApiResponse from "../../../utils/build-response.js";
import createServiceContext from "../../../utils/create-service-context.js";

const factory = createFactory();

const resolveUrlController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description:
			"Get the URL a media item is shown at, by its ID. Images can take a preset and a format.",
		tags: ["content-media"],
		summary: "Get Media URL",
		security: openApi.security(),
		responses: openApi.responses({
			dataSchema: controllerSchemas.content.resolveUrl.response,
		}),
		parameters: openApi.parameters({
			params: controllerSchemas.content.resolveUrl.params,
			query: controllerSchemas.content.resolveUrl.query.string,
		}),
	})),
	externalAuthentication(),
	externalScopes([ExternalScopes.MediaResolveUrl]),
	validate("param", controllerSchemas.content.resolveUrl.params),
	validate("query", controllerSchemas.content.resolveUrl.query.string),
	cache({
		ttlSeconds: 5 * 60,
		mode: "include-query",
		tags: (c) => [
			cacheKeys.http.tags.contentMedia,
			cacheKeys.http.tags.contentMediaSingle(c.req.param("id") ?? ""),
		],
	}),
	async (c) => {
		const { id } = c.req.valid("param");
		const { preset, format } = c.req.valid("query");
		const context = createServiceContext(c);

		const media = await serviceWrapper(mediaServices.resolveUrl, {
			transaction: false,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.media.fetch.error.name"),
				message: copy("server:core.routes.media.fetch.error.message"),
			},
		})(context, {
			id: Number.parseInt(id, 10),
			options: { preset, format },
			actor: { type: "content" },
		});
		if (media.error) throw new LucidError(media.error);

		c.status(200);
		return c.json(
			formatApiResponse(c, {
				data: media.data,
			}),
		);
	},
);

export default resolveUrlController;
