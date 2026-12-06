import { copy } from "../../../../libs/i18n/index.js";
import { getCollectionPermission } from "../../../../libs/permission/collection-permissions.js";
import { getPermittedCollectionKeys } from "../../../../libs/permission/readable-collections.js";
import { defineCoreTool } from "../../../../libs/tools/define-tool.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import writeChanges from "../helpers/write-changes.js";
import type { DocumentWriteToolOptions } from "../types.js";
import unpublishDocument from "./handler.js";
import unpublishRequested from "./requested.js";
import { inputSchema, outputSchema } from "./schema.js";

const key = "lucid_documents_unpublish";

export const unpublishDocumentAgentTool = (
	options: DocumentWriteToolOptions = {},
) =>
	defineCoreTool({
		key,
		label: copy("admin:core.tools.lucid_documents_unpublish.label"),
		description: options.direct
			? "Unpublish a document from an environment, eg. production. Environments that require review open an unpublish request instead. Pass requestId to add it to an open unpublish request."
			: "Request unpublishing a document from an environment, eg. production. It opens an unpublish request, and the document stays published until people approve it. This chat's open unpublish request for the document is reused. Pass requestId to add it to another open unpublish request.",
		input: inputSchema,
		output: outputSchema,
		agent: {
			permissions: [],
			//* Requests already receive review, so only direct writes need confirmation.
			requiresConfirmation: options.direct
				? ({ input, config }) => !unpublishRequested(config, input)
				: false,
			inputPermissions: ({ input: { collectionKey } }) => [
				getCollectionPermission(collectionKey, "read"),
			],
		},
		handler: async ({ context, input, execution }) => {
			const result = await serviceWrapper(unpublishDocument, {
				transaction: true,
			})(context, {
				input,
				actor: execution.actor,
				conversationId: execution.run.conversationId,
				toolKey: key,
				direct: options.direct ?? false,
				allowedCollectionKeys: getPermittedCollectionKeys(
					context.config,
					execution.authority,
					options.collections,
				),
			});
			if (result.error) throw new LucidError(result.error);

			const { output } = result.data;
			const labels = context.config.collections.find(
				(collection) => collection.key === input.collectionKey,
			)?.getData.details.labels;

			return {
				output,
				changes: writeChanges(output),
				summary: copy(
					output.outcome === "requested"
						? "admin:core.tools.lucid_documents_unpublish.summary.requested"
						: "admin:core.tools.lucid_documents_unpublish.summary",
					{
						data: {
							id: output.document.id,
							target: input.environment,
							collection:
								context.translate(labels?.singular) ?? input.collectionKey,
						},
					},
				),
			};
		},
	}).agent;
