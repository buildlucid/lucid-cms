import z from "zod";
import { isJobDefinition } from "../../jobs/registry.js";
import type { AnyJobDefinition } from "../../jobs/types.js";
import { actorSchema } from "../../permission/actor.js";

export const enqueueSchema = z.object({
	job: z.custom<AnyJobDefinition>(
		isJobDefinition,
		"Provide a job created with defineJob.",
	),
	/** A user actor is recorded as the job's creator. System jobs have none. */
	actor: actorSchema,
	options: z
		.object({
			runAt: z.date().optional(),
			idempotencyKey: z.string().trim().min(1).optional(),
		})
		.optional(),
});
