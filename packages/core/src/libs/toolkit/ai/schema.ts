import z from "zod";
import constants from "../../../constants/constants.js";
import { toolkitActorSchema } from "../../permission/toolkit-actor.js";

const limits = constants.customGeneration;

/** Identifies the caller in AI usage. */
export const sourceSchema = z.string().trim().min(1).max(100);

/** Reuses the first result on retry without a new charge. */
export const idempotencyKeySchema = z.string().trim().min(1).max(200);

export const generationInputSchema = z.object({
	/** Who the generation is for. A user's ID is recorded with its usage. */
	actor: toolkitActorSchema,
	source: sourceSchema,
	/** How the model should behave, such as its role and tone. */
	instructions: z
		.string()
		.trim()
		.min(1)
		.max(limits.maxInstructionsLength)
		.optional(),
	prompt: z.string().trim().min(1).max(limits.maxPromptLength),
	/** Preferred model from the text catalogue. Lucid may use another based on organisation access. */
	model: z.string().trim().min(1).max(200).optional(),
	/** Output token limit, including reasoning. */
	maxOutputTokens: z
		.number()
		.int()
		.min(limits.minOutputTokens)
		.max(limits.maxOutputTokens)
		.optional(),
	/** Groups calls in AI usage. */
	sessionId: z.uuid().optional(),
	idempotencyKey: idempotencyKeySchema.optional(),
});
