import z from "zod";
import { actorSchema } from "../../../permission/actor.js";

export const inputSchema = z.object({
	/** The storage adapter holding the file. */
	adapterKey: z.string().trim().min(1),
	/** The file's storage key. */
	key: z.string().trim().min(1),
	/** Who reported the change, passed to `afterChange` hooks. Usually `{ type: "system" }` for a provider webhook. */
	actor: actorSchema,
});
