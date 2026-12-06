import z from "zod";
import { generationInputSchema } from "../schema.js";

export const inputSchema = generationInputSchema.extend({
	/**
	 * Zod schema for the generated value.
	 * @remarks Uses Zod's marker to recognize schemas from other installations.
	 */
	schema: z.custom<z.ZodType>(
		(value) => typeof value === "object" && value !== null && "_zod" in value,
		{ message: "Provide a Zod schema" },
	),
});

export const outputSchema = z.object({
	model: z.string(),
	object: z.unknown(),
});
