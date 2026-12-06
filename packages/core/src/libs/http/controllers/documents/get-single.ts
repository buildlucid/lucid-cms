import { createFactory } from "hono/factory";
import {
	controllerSchemas,
	documentRefsResponseSchema,
} from "../../../../schemas/documents.js";
import { documentServices } from "../../../../services/index.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import type { DocumentVersionType } from "../../../db/tables/index.js";
import { copy } from "../../../i18n/index.js";
import authenticate from "../../middleware/authenticate.js";
import collectionPermissions from "../../middleware/collection-permissions.js";
import validate from "../../middleware/validate.js";
import openApi from "../../openapi/index.js";
import buildFormattedQuery from "../../utils/build-formatted-query.js";
import formatApiResponse from "../../utils/build-response.js";
import createServiceContext from "../../utils/create-service-context.js";

const factory = createFactory();

const getSingleController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description: "Get a single document from the collection key and ID.",
		tags: ["documents"],
		summary: "Get Document",
		responses: openApi.responses({
			dataSchema: controllerSchemas.getSingle.response,
			refsSchema: documentRefsResponseSchema,
		}),
		parameters: openApi.parameters({
			params: controllerSchemas.getSingle.params,
			query: controllerSchemas.getSingle.query.string,
		}),
	})),
	authenticate(),
	validate("param", controllerSchemas.getSingle.params),
	validate("query", controllerSchemas.getSingle.query.string),
	collectionPermissions("read"),
	async (c) => {
		const { collectionKey, id, versionOrId } = c.req.valid("param");
		const context = createServiceContext(c);
		const formattedQuery = await buildFormattedQuery(
			c,
			controllerSchemas.getSingle.query.formatted,
		);

		const isVersionId = !Number.isNaN(Number(versionOrId));

		const document = await serviceWrapper(documentServices.getSingle, {
			transaction: false,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.document.fetch.error.name"),
				message: copy("server:core.routes.document.fetch.error.message"),
			},
		})(context, {
			authUser: c.get("auth"),
			id: Number.parseInt(id, 10),
			version: !isVersionId ? (versionOrId as DocumentVersionType) : undefined,
			versionId: isVersionId ? Number.parseInt(versionOrId, 10) : undefined,
			collectionKey,
			query: formattedQuery,
		});
		if (document.error) throw new LucidError(document.error);

		c.status(200);
		return c.json(
			formatApiResponse(c, {
				data: document.data.document,
				refs: document.data.refs,
			}),
		);
	},
);

export default getSingleController;
