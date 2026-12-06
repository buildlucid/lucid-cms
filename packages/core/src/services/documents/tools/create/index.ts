import { copy } from "../../../../libs/i18n/index.js";
import { getCollectionPermission } from "../../../../libs/permission/collection-permissions.js";
import { getPermittedCollectionKeys } from "../../../../libs/permission/readable-collections.js";
import { defineCoreTool } from "../../../../libs/tools/define-tool.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import requiresReview from "../../helpers/requires-review.js";
import writeChanges from "../helpers/write-changes.js";
import type { DocumentWriteToolOptions } from "../types.js";
import createDocument from "./handler.js";
import { inputSchema, outputSchema } from "./schema.js";

const key = "lucid_documents_create";

export const createDocumentAgentTool = (
	options: DocumentWriteToolOptions = {},
) =>
	defineCoreTool({
		key,
		label: copy("admin:core.tools.lucid_documents_create.label"),
		description: options.direct
			? "Create a document in a collection. Use lucid_collections_describe first for its fields, bricks and writing instructions. It is saved straight away, unless the collection requires review, when it opens a create request for people to approve. To change a requested document before approval, call lucid_documents_update with the returned requestId."
			: "Create a document in a collection. Use lucid_collections_describe first for its fields, bricks and writing instructions. It opens a create request, and the document stays hidden until people approve it. To change it before then, call lucid_documents_update with the returned requestId.",
		input: inputSchema,
		output: outputSchema,
		agent: {
			permissions: [],
			//* Requests already receive review, so only direct writes need confirmation.
			requiresConfirmation: options.direct
				? ({ input, config }) =>
						!requiresReview(
							config.collections.find(
								(collection) => collection.key === input.collectionKey,
							),
							{ type: "create" },
						)
				: false,
			inputPermissions: ({ input: { collectionKey } }) => [
				getCollectionPermission(collectionKey, "read"),
			],
		},
		handler: async ({ context, input, execution }) => {
			const result = await serviceWrapper(createDocument, {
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
						? "admin:core.tools.lucid_documents_create.summary.requested"
						: "admin:core.tools.lucid_documents_create.summary",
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
