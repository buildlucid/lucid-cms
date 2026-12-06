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
import buildFormattedQuery from "../../../utils/build-formatted-query.js";
import formatApiResponse from "../../../utils/build-response.js";
import createServiceContext from "../../../utils/create-service-context.js";

const factory = createFactory();

const getMultipleController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description:
			"Get multiple media items by filters via an external credential. Supports pagination and translated metadata.",
		tags: ["content-media"],
		summary: "Get Multiple Media",
		security: openApi.security(),
		responses: openApi.responses({
			dataSchema: controllerSchemas.content.getMultiple.response,
			paginated: true,
		}),
		parameters: openApi.parameters({
			query: controllerSchemas.content.getMultiple.query.string,
		}),
	})),
	externalAuthentication(),
	externalScopes([ExternalScopes.MediaRead]),
	validate("query", controllerSchemas.content.getMultiple.query.string),
	cache({
		ttlSeconds: 5 * 60,
		mode: "include-query",
		tags: [cacheKeys.http.tags.contentMedia],
		keyContext: (c) => ({ localization: c.get("config").localization }),
	}),
	async (c) => {
		const formattedQuery = await buildFormattedQuery(
			c,
			controllerSchemas.content.getMultiple.query.formatted,
			{
				nullableFields: ["folderId"],
			},
		);
		const { locale, fallbackLocale } = c.req.valid("query");
		const context = createServiceContext(c);

		const media = await serviceWrapper(mediaServices.getMultiple, {
			transaction: false,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.media.fetch.error.name"),
				message: copy("server:core.routes.media.fetch.error.message"),
			},
		})(context, {
			query: formattedQuery,
			actor: { type: "content" },
			locale,
			fallbackLocale,
			public: true,
		});
		if (media.error) throw new LucidError(media.error);

		c.status(200);
		return c.json(
			formatApiResponse(c, {
				data: media.data.data,
				pagination: {
					count: media.data.count,
					page: formattedQuery.page,
					perPage: formattedQuery.perPage,
				},
			}),
		);
	},
);

export default getMultipleController;
