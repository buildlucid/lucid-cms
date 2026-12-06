import constants from "../../../../constants/constants.js";
import { isAiFeatureEnabled } from "../../../../libs/config/ai-features.js";
import { copy } from "../../../../libs/i18n/index.js";
import { Permissions } from "../../../../libs/permission/definitions.js";
import { defineCoreTool } from "../../../../libs/tools/define-tool.js";
import { LucidError } from "../../../../utils/errors/index.js";
import dedent from "../../../../utils/helpers/dedent.js";
import generateImage from "../generate-image/handler.js";
import prepareImageSettings from "../generate-image/prepare.js";
import {
	outputSchema,
	settingsDataSchema,
	settingsResponseSchema,
} from "../generate-image/schema.js";
import checkSource from "./check-source.js";
import { editImageToolKey } from "./constants.js";
import { inputSchema } from "./schema.js";

/** Creates an edited copy of a Lucid image, preserving the original. */
export const editImageAgentTool = () =>
	defineCoreTool({
		key: editImageToolKey,
		label: copy("admin:core.tools.lucid_media_edit_image.label"),
		description: dedent(`
			Change an existing Lucid image with Lucid AI, saving the result as new media and leaving the original as it was. Only use it when the person asks you to change a specific image; to create a new image, use lucid_media_generate_image instead.
			Write the prompt, title and alt text about what the image really shows. If you haven't seen it described, look at it with your media analysis tool first.
			The image is shown in the chat and linked to it, so don't preview or link it again.
			Takes up to a few minutes and uses Lucid credits.
		`),
		input: inputSchema,
		output: outputSchema,
		agent: {
			outputVersion: 1,
			permissions: [Permissions.AiGenerateImages],
			capabilities: { media: { generate: { image: true } } },
			available: ({ config, aiAccess }) =>
				isAiFeatureEnabled(config, "imageGeneration", aiAccess),
			describe: ({ input }) =>
				copy("admin:core.tools.lucid_media_edit_image.describe", {
					data: { id: input.mediaId },
				}),
			interaction: {
				key: constants.agent.widgets.imageSettings,
				version: 1,
				data: settingsDataSchema,
				response: () => settingsResponseSchema,
				skippable: true,
				prepare: async ({ context, input, execution }) => {
					const source = await checkSource(context, {
						mediaId: input.mediaId,
						execution,
					});
					if (source.error) throw new LucidError(source.error);

					const settings = await prepareImageSettings({
						input,
						editMediaId: input.mediaId,
					});
					if (settings.error) throw new LucidError(settings.error);
					return settings.data;
				},
			},
		},
		handler: async ({ context, input, execution, response }) => {
			const source = await checkSource(context, {
				mediaId: input.mediaId,
				execution,
			});
			if (source.error) throw new LucidError(source.error);

			const result = await generateImage(context, {
				toolKey: editImageToolKey,
				input,
				settings: response,
				editMediaId: input.mediaId,
				execution,
				summary: copy("admin:core.tools.lucid_media_edit_image.summary", {
					data: { id: input.mediaId },
				}),
			});
			if (result.error) throw new LucidError(result.error);
			return result.data;
		},
	}).agent;
