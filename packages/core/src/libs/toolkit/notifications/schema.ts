import z from "zod";
import { isNotificationDefinition } from "../../notifications/registry.js";
import type { AnyNotificationDefinition } from "../../notifications/types.js";
import { actorSchema } from "../../permission/actor.js";

const type = z.custom<AnyNotificationDefinition>(
	isNotificationDefinition,
	"Provide a notification type created with defineNotification.",
);

export const sendSchema = z.strictObject({
	type,
	data: z.record(z.string(), z.unknown()),
	key: z.string().trim().min(1).optional(),
	fingerprint: z.string().trim().min(1).optional(),
	recipients: z.array(z.number().int().positive()).optional(),
	actor: actorSchema,
});

export const upsertSchema = sendSchema.extend({
	key: z.string().trim().min(1),
});

export const resolveSchema = z.strictObject({
	type,
	key: z.string().trim().min(1),
	actor: actorSchema,
});
