import z from "zod";
import { actorSchema } from "../../../permission/actor.js";

export const inputSchema = z.strictObject({
	/** Use a system actor for scripts, or a user actor to export only what that user can read. */
	actor: actorSchema,
	/** What to export by resource. Each resource checks its own selection. */
	select: z.record(z.string(), z.unknown()),
	/** Also export documents the selected records link to, one level deep. Defaults to false. */
	linked: z.boolean().optional(),
});
