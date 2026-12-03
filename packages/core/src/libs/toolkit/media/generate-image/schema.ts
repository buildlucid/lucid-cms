import z from "zod";
import {
	mediaImageAspectRatioSchema,
	mediaImageOptionSchema,
} from "../../../../schemas/ai.js";
import { savedGenerationSchema, translationsSchema } from "../schema.js";

export const inputSchema = savedGenerationSchema.extend({
	prompt: z.string().trim().min(1).max(8_000),
	/** Preferred ratio, such as `16:9`. Falls back to the model's first ratio. */
	aspectRatio: mediaImageAspectRatioSchema.optional(),
	/** Unsupported preferences use the model's defaults. */
	resolution: mediaImageOptionSchema.optional(),
	quality: mediaImageOptionSchema.optional(),
	outputFormat: mediaImageOptionSchema.optional(),
	alt: translationsSchema.optional(),
});
