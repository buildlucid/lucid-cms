import { copy } from "../../../../libs/i18n/index.js";
import { Permissions } from "../../../../libs/permission/definitions.js";
import { defineCoreTool } from "../../../../libs/tools/define-tool.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import { addMediaToLibraryToolKey } from "./constants.js";
import addMediaToLibrary from "./handler.js";
import { inputSchema, outputSchema } from "./schema.js";

export const addMediaToLibraryAgentTool = () =>
	defineCoreTool({
		key: addMediaToLibraryToolKey,
		label: copy("admin:core.tools.lucid_media_add_to_library.label"),
		description:
			"Add personal media to the media library so it can be used in documents. Only the person who owns it can do this. Asks them to confirm first, as it may make the file public.",
		input: inputSchema,
		output: outputSchema,
		agent: {
			permissions: [Permissions.MediaCreate],
			requiresConfirmation: true,
			describe: ({ input }) =>
				copy(
					input.public
						? "admin:core.tools.lucid_media_add_to_library.public.describe"
						: "admin:core.tools.lucid_media_add_to_library.describe",
					{ data: { id: input.mediaId } },
				),
		},
		handler: async ({ context, input, execution }) => {
			const result = await serviceWrapper(addMediaToLibrary, {
				transaction: true,
			})(context, { input, authority: execution.authority });
			if (result.error) throw new LucidError(result.error);

			return {
				...result.data,
				changes: [{ type: "media", mediaId: input.mediaId }],
				summary: copy(
					input.public
						? "admin:core.tools.lucid_media_add_to_library.public.summary"
						: "admin:core.tools.lucid_media_add_to_library.summary",
					{ data: { id: input.mediaId } },
				),
			};
		},
	}).agent;
