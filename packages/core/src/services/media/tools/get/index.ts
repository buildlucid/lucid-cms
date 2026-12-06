import { copy } from "../../../../libs/i18n/index.js";
import { ExternalScopes } from "../../../../libs/permission/external-scopes.js";
import { defineCoreTool } from "../../../../libs/tools/define-tool.js";
import { LucidError } from "../../../../utils/errors/index.js";
import getMedia from "./handler.js";
import { inputSchema, outputSchema } from "./schema.js";

export const getMediaMcpTool = () =>
	defineCoreTool({
		key: "lucid_media_get",
		label: copy("admin:core.tools.lucid_media_get.label"),
		description:
			"Read a media library item's metadata: title, alt text, description, audio transcript, file details, folder and delivery URL.",
		input: inputSchema,
		output: outputSchema,
		readOnly: true,
		mcp: {
			scopes: [ExternalScopes.MediaRead],
		},
		handler: async ({ context, input }) => {
			const result = await getMedia(context, { input });
			if (result.error) throw new LucidError(result.error);
			return result.data;
		},
	}).mcp;

export const getMediaAgentTool = () =>
	defineCoreTool({
		key: "lucid_media_get",
		label: copy("admin:core.tools.lucid_media_get.label"),
		description:
			"Read a media item's metadata: title, alt text, description, audio transcript, file details, folder and delivery URL. Works for library media and personal media of the person you act for, such as chat uploads. Values use the shape lucid_media_update accepts.",
		input: inputSchema,
		output: outputSchema,
		readOnly: true,
		agent: {
			//* media access is checked when resolved, so people can read their own uploads without `media:read`
			permissions: [],
			parallelSafe: true,
		},
		handler: async ({ context, input, execution }) => {
			const result = await getMedia(context, {
				input,
				authority: execution.authority,
			});
			if (result.error) throw new LucidError(result.error);

			return {
				...result.data,
				summary: copy("admin:core.tools.lucid_media_get.summary", {
					data: { id: input.mediaId },
				}),
			};
		},
	}).agent;
