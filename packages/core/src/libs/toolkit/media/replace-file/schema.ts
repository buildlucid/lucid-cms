import z from "zod";
import { actorSchema } from "../../../permission/actor.js";
import {
	fileMetadataSchema,
	fileSchema,
	originSchema,
	uploadValidationSchema,
} from "../schema.js";

export const inputSchema = fileMetadataSchema.extend({
	/** Media ID to preserve. The replacement must have the same media type. */
	id: z.number().int().positive(),
	file: fileSchema,
	actor: actorSchema,
	/** Omit to preserve the current origin. */
	origin: originSchema.optional(),
	validation: uploadValidationSchema.optional(),
});
