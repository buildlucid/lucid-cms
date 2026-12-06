import z from "zod";
import { actorSchema } from "../../permission/actor.js";

export const userReadSchema = z.strictObject({
	/** Returns what the actor could see in the admin, defaulting to a trusted system read. */
	actor: actorSchema.default({ type: "system" }),
});
