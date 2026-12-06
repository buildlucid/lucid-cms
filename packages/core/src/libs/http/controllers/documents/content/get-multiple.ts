import { createFactory } from "hono/factory";
import { controllerSchemas } from "../../../../../schemas/documents.js";
import { documentServices } from "../../../../../services/index.js";
import { LucidError } from "../../../../../utils/errors/index.js";
import serviceWrapper from "../../../../../utils/services/service-wrapper.js";
import { copy } from "../../../../i18n/index.js";
import contentCacheTags from "../../../../kv/content-cache-tags.js";
import { ExternalScopes } from "../../../../permission/external-scopes.js";
import { getScopedCollectionKeys } from "../../../../permission/readable-collections.js";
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
			"Get multiple documents by filters via an external credential.",
		tags: ["content-documents"],
		summary: "Get Multiple Documents",
		security: openApi.security(),
		responses: openApi.responses({
			dataSchema: controllerSchemas.content.getMultiple.response,
			paginated: true,
		}),
		parameters: openApi.parameters({
			params: controllerSchemas.content.getMultiple.params,
			query: controllerSchemas.content.getMultiple.query.string,
		}),
	})),
	externalAuthentication(),
	validate("param", controllerSchemas.content.getMultiple.params),
	externalScopes((c) => [
		ExternalScopes.DocumentRead(c.req.param("collectionKey") ?? ""),
	]),
	validate("query", controllerSchemas.content.getMultiple.query.string),
	cache({
		ttlSeconds: 24 * 60 * 60,
		mode: "include-query",
		bypass: (c) => c.req.query("preview") !== undefined,
		tags: (c) =>
			contentCacheTags.read(
				c.get("config").collections,
				c.req.param("collectionKey") ?? "",
				//* the query is validated by now, and its schema trims the version
				c.req.query("version")?.trim() ?? "",
				{
					include: c.req.query("include")?.split(","),
					sort: c.req.query("sort"),
					//* the parameters' names, such as `filter[updatedAt:gt]`
					filter: Object.keys(c.req.queries()),
				},
			),
		keyContext: (c) => {
			const auth = c.get("externalAuth");
			const config = c.get("config");
			return {
				localization: config.localization,
				//* environments name the versions meta lists and the versions relations resolve to
				collections: config.collections.map((collection) => [
					collection.key,
					collection.config.localized,
					collection.config.publishing?.environments?.map((environment) => [
						environment.key,
						environment.collectionVersions ?? null,
					]) ?? [],
				]),
				principal:
					auth.principal.type === "user"
						? `user:${auth.principal.userId}`
						: "system",
				scopes: [...auth.scopes].sort(),
			};
		},
	}),
	async (c) => {
		const { collectionKey } = c.req.valid("param");
		const { preview, version, locale, fallbackLocale, depth } =
			c.req.valid("query");

		const context = createServiceContext(c);
		const formattedQuery = await buildFormattedQuery(
			c,
			controllerSchemas.content.getMultiple.query.formatted,
		);

		const documents = await serviceWrapper(
			documentServices.content.getMultiple,
			{
				transaction: false,
				defaultError: {
					type: "basic",
					name: copy("server:core.routes.document.fetch.error.name"),
					message: copy("server:core.routes.document.fetch.error.message"),
				},
			},
		)(context, {
			collectionKey,
			versionType: version,
			preview,
			locale,
			fallbackLocale,
			depth,
			query: formattedQuery,
			allowedCollectionKeys: getScopedCollectionKeys(
				context.config,
				c.get("externalAuth").scopes,
			),
			actor: c.get("externalAuth").principal,
		});
		if (documents.error) throw new LucidError(documents.error);

		if (preview !== undefined) {
			c.header("Cache-Control", "private, no-store");
			c.header("Pragma", "no-cache");
			c.header("Referrer-Policy", "no-referrer");
		}

		c.status(200);
		return c.json(
			formatApiResponse(c, {
				data: documents.data.documents,
				pagination: {
					count: documents.data.count,
					page: formattedQuery.page,
					perPage: formattedQuery.perPage,
				},
			}),
		);
	},
);

export default getMultipleController;
