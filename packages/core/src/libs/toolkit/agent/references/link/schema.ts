import z from "zod";
import { agentReferenceInputSchema } from "../../../../../schemas/agent-references.js";
import { actorSchema } from "../../../../permission/actor.js";

export const inputSchema = z.strictObject({
	/** The chat to link to, eg. `execution.run.conversationId`. */
	conversationId: z.uuid(),
	/** Key of the tool managing the links. People see it as the reason they cannot remove them. */
	toolKey: z.string().trim().min(1),
	references: z.array(agentReferenceInputSchema),
	/** Who is linking them, such as `execution.actor`. */
	actor: actorSchema,
});
