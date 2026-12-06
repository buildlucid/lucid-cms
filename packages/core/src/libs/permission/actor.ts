import z from "zod";

/** The agent run acting for the user or the system, if one is. */
const agentRunIdSchema = z.uuid().optional();

/** User actor whose live permissions apply, required for actions such as approving. */
export const userActorSchema = z.strictObject({
	type: z.literal("user"),
	userId: z.number().int().positive(),
	agentRunId: agentRunIdSchema,
});

/** Identifies user or system changes, with no user attribution for system changes. */
export const actorSchema = z.discriminatedUnion("type", [
	z.strictObject({ type: z.literal("system"), agentRunId: agentRunIdSchema }),
	userActorSchema,
]);

/**
 * Who acts: a user with their live permissions, or the trusted system, each optionally through an
 * agent run. Toolkit writes take it as `actor`, tools get it as `execution.actor` and hooks as
 * `meta.actor`.
 */
export type Actor = z.infer<typeof actorSchema>;
