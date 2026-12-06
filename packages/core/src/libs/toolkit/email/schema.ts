import z from "zod";
import { actorSchema } from "../../permission/actor.js";

export const emailReadSchema = z.strictObject({
	/** Reads as this user, who needs `emails:read`. Defaults to a trusted system read. */
	actor: actorSchema.default({ type: "system" }),
});
