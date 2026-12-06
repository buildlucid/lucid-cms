import { copy } from "../../../../libs/i18n/index.js";
import {
	type CollectionToolOptions,
	getPermittedCollectionKeys,
} from "../../../../libs/permission/readable-collections.js";
import { defineCoreTool } from "../../../../libs/tools/define-tool.js";
import { LucidError } from "../../../../utils/errors/index.js";
import getOverview from "./handler.js";
import { inputSchema, outputSchema } from "./schema.js";

export const getRequestsOverviewAgentTool = (
	options: CollectionToolOptions = {},
) =>
	defineCoreTool({
		key: "lucid_requests_overview",
		label: copy("admin:core.tools.lucid_requests_overview.label"),
		description:
			"Count open requests by type and state, and how many documents in each collection's environments are behind latest or unpublished, as the review_overview screen shows. Use it to see what needs attention or is waiting to go live, then list the requests with lucid_requests_find or the documents with lucid_documents_find.",
		input: inputSchema,
		output: outputSchema,
		readOnly: true,
		agent: {
			//* request services only show people the requests they're involved in
			permissions: [],
			parallelSafe: true,
		},
		handler: async ({ context, execution }) => {
			const result = await getOverview(context, {
				actor: execution.actor,
				allowedCollectionKeys: getPermittedCollectionKeys(
					context.config,
					execution.authority,
					options.collections,
				),
			});
			if (result.error) throw new LucidError(result.error);

			return {
				output: result.data.output,
				summary: copy("admin:core.tools.lucid_requests_overview.summary"),
			};
		},
	}).agent;
