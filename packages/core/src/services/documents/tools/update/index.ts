import { copy } from "../../../../libs/i18n/index.js";
import { getCollectionPermission } from "../../../../libs/permission/collection-permissions.js";
import { getPermittedCollectionKeys } from "../../../../libs/permission/readable-collections.js";
import { defineCoreTool } from "../../../../libs/tools/define-tool.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import requiresReview from "../../helpers/requires-review.js";
import writeChanges from "../helpers/write-changes.js";
import type { DocumentWriteToolOptions } from "../types.js";
import updateDocument from "./handler.js";
import { inputSchema, outputSchema } from "./schema.js";

const key = "lucid_documents_update";

export const updateDocumentAgentTool = (
	options: DocumentWriteToolOptions = {},
) =>
	defineCoreTool({
		key,
		label: copy("admin:core.tools.lucid_documents_update.label"),
		description: ({ screen }) =>
			[
				options.direct
					? "Update a document's fields and bricks, sending only what changes. Read it with lucid_documents_get first and reuse its refs. Before writing new copy, check lucid_collections_describe for the collection's writing instructions. Changes are saved to latest, unless the collection reviews updates, when they're proposed in an update request. Pass requestId to change a request's proposal instead, eg. a document waiting in a create request."
					: "Update a document's fields and bricks, sending only what changes. Read it with lucid_documents_get first and reuse its refs. Before writing new copy, check lucid_collections_describe for the collection's writing instructions. Changes are proposed in an update request for people to review and approve, and this chat's open request for the document is reused. Pass requestId to change a specific request, eg. a document waiting in a create request.",
				screen === "document"
					? "For the document the person has open in the document builder, use lucid_builder_update instead, which keeps their unsaved changes."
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
				? ({ input, config }) =>
						input.requestId === undefined &&
						!requiresReview(
							config.collections.find(
								(collection) => collection.key === input.collectionKey,
							),
							{ type: "update" },
						)
				: false,
			inputPermissions: ({ input: { collectionKey } }) => [
				getCollectionPermission(collectionKey, "read"),
			],
		},
		handler: async ({ context, input, execution }) => {
			const result = await serviceWrapper(updateDocument, {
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
						? "admin:core.tools.lucid_documents_update.summary.requested"
						: "admin:core.tools.lucid_documents_update.summary",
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
