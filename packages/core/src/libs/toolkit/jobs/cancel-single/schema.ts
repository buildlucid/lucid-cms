import z from "zod";
import { actorSchema } from "../../../permission/actor.js";

export const inputSchema = z.object({
	id: z.string().min(1),
	actor: actorSchema,
});
