import z from "zod";
import { actorSchema } from "../../../permission/actor.js";

export const inputSchema = z.object({
	ids: z.array(z.string().min(1)),
	actor: actorSchema,
});
