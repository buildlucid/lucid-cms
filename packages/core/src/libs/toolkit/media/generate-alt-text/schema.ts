import z from "zod";
import { generationSchema } from "../schema.js";

export const inputSchema = generationSchema.extend({
	id: z.number().int().positive(),
	/** Optional focus for the alt text. */
	instructions: z.string().trim().min(1).max(8_000).optional(),
	/** Locales to describe the image in. Defaults to all. */
	locales: z
		.array(z.string().trim().min(2).max(32))
		.min(1)
		.refine((locales) => new Set(locales).size === locales.length, {
			message: "Locales must be unique.",
		})
		.optional(),
});
