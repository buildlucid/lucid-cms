import z from "zod";
import { actorSchema } from "../../../permission/actor.js";

export const inputSchema = z.object({
	key: z.string().trim().min(1),
	/** Who made the change that queues it, such as a hook's `meta.actor`. Like a trigger, it needs no permission. */
	actor: actorSchema,
});
