import z from "zod";
import { actorSchema } from "../../../permission/actor.js";

export const inputSchema = z.object({
	key: z.string().trim().min(1),
	/** Who the run is for. User actors need the deploy's `run` permission. */
	actor: actorSchema,
});
