import { copy } from "../../../../libs/i18n/index.js";
import { getCollectionPermission } from "../../../../libs/permission/collection-permissions.js";
import { ExternalScopes } from "../../../../libs/permission/external-scopes.js";
import {
	type CollectionToolOptions,
	getPermittedCollectionKeys,
	getScopedCollectionKeys,
	limitCollections,
} from "../../../../libs/permission/readable-collections.js";
import { defineCoreTool } from "../../../../libs/tools/define-tool.js";
import getMcpActor from "../../../../libs/tools/get-mcp-actor.js";
import { LucidError } from "../../../../utils/errors/index.js";
import findDocuments from "./handler.js";
import { inputSchema, outputSchema } from "./schema.js";

export const findDocumentsMcpTool = (options: CollectionToolOptions = {}) =>
	defineCoreTool({
		key: "lucid_documents_find",
		label: copy("admin:core.tools.lucid_documents_find.label"),
		description:
			"Search a collection for documents matching field, brick, or repeater filters, including nested fields. Returns paginated summaries; read a document with lucid_documents_get for its bricks.",
		input: inputSchema,
		output: outputSchema,
		readOnly: true,
		mcp: {
			scopes: [],
			inputScopes: ({ input: { collectionKey } }) => [
				ExternalScopes.DocumentRead(collectionKey),
			],
			possibleScopes: ({ config }) =>
				limitCollections(config.collections, options.collections).map(
					(collection) => ExternalScopes.DocumentRead(collection.key),
				),
		},
		handler: async ({ context, input, execution }) => {
			const result = await findDocuments(context, {
				input,
				allowedCollectionKeys: getScopedCollectionKeys(
					context.config,
					execution.authority.scopes,
					options.collections,
				),
				actor: getMcpActor(execution.authority),
			});
			if (result.error) throw new LucidError(result.error);
			return result.data;
		},
	}).mcp;

export const findDocumentsAgentTool = (options: CollectionToolOptions = {}) =>
	defineCoreTool({
		key: "lucid_documents_find",
		label: copy("admin:core.tools.lucid_documents_find.label"),
		description:
			"Search a collection for documents matching field, brick, or repeater filters, including nested fields. Returns paginated summaries; read a document with lucid_documents_get for its bricks and before updating it.",
		input: inputSchema,
		output: outputSchema,
		readOnly: true,
		agent: {
			permissions: [],
			parallelSafe: true,
			inputPermissions: ({ input: { collectionKey } }) => [
				getCollectionPermission(collectionKey, "read"),
			],
		},
		handler: async ({ context, input, execution }) => {
			const result = await findDocuments(context, {
				input,
				allowedCollectionKeys: getPermittedCollectionKeys(
					context.config,
					execution.authority,
					options.collections,
				),
				actor: execution.actor,
				reader: execution.authority,
			});
			if (result.error) throw new LucidError(result.error);

			const labels = context.config.collections.find(
				(collection) => collection.key === input.collectionKey,
			)?.getData.details.labels;

			return {
				...result.data,
				summary: copy(
					result.data.output.data.length === 1
						? "admin:core.tools.lucid_documents_find.summary.one"
						: "admin:core.tools.lucid_documents_find.summary",
					{
						data: {
							count: result.data.output.data.length,
							collection:
								context.translate(labels?.plural) ?? input.collectionKey,
						},
					},
				),
			};
		},
	}).agent;
