import { copy } from "../../../../libs/i18n/index.js";
import { getCollectionPermission } from "../../../../libs/permission/collection-permissions.js";
import { getPermittedCollectionKeys } from "../../../../libs/permission/readable-collections.js";
import { defineCoreTool } from "../../../../libs/tools/define-tool.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import writeChanges from "../helpers/write-changes.js";
import type { DocumentWriteToolOptions } from "../types.js";
import deleteDocument from "./handler.js";
import deleteRequested from "./requested.js";
import { inputSchema, outputSchema } from "./schema.js";

const key = "lucid_documents_delete";

export const deleteDocumentAgentTool = (
	options: DocumentWriteToolOptions = {},
) =>
	defineCoreTool({
		key,
		label: copy("admin:core.tools.lucid_documents_delete.label"),
		description: ({ screen }) =>
			[
				options.direct
					? "Delete a document by moving it to the bin, where people can restore it. Collections that require review open a delete request instead. Pass requestId to add it to an open delete request."
					: "Request deleting a document. It opens a delete request, and the document is only moved to the bin once people approve it. This chat's open delete request for the document is reused. Pass requestId to add it to another open delete request.",
				options.direct && screen === "document"
					? "Deleting a document someone has open in the document builder is refused, including the one the person has open."
					: "",
			]
				.filter(Boolean)
				.join(" "),
		input: inputSchema,
		output: outputSchema,
		agent: {
			permissions: [],
			//* Requests already receive review, so only direct writes need confirmation.
			requiresConfirmation: options.direct
				? ({ input, config }) => !deleteRequested(config, input)
				: false,
			inputPermissions: ({ input: { collectionKey } }) => [
				getCollectionPermission(collectionKey, "read"),
			],
		},
		handler: async ({ context, input, execution }) => {
			const result = await serviceWrapper(deleteDocument, {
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
						? "admin:core.tools.lucid_documents_delete.summary.requested"
						: "admin:core.tools.lucid_documents_delete.summary",
					{
						data: {
							id: output.document.id,
							collection:
								context.translate(labels?.singular) ?? input.collectionKey,
						},
					},
				),
			};
		},
	}).agent;
