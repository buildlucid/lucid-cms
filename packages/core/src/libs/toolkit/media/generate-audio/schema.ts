import z from "zod";
import constants from "../../../../constants/constants.js";
import { savedGenerationSchema } from "../schema.js";

export const inputSchema = savedGenerationSchema.extend({
	/** The text to speak. */
	script: z.string().trim().min(1).max(constants.media.transcriptMaxLength),
	/** Tone and pacing guidance for models that support it. */
	instructions: z.string().trim().min(1).max(2_000).optional(),
	/** A voice the model offers. Its default voice is used otherwise. */
	voice: z.string().trim().min(1).max(200).optional(),
});
