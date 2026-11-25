import { z } from "@lucidcms/core";
import type { RouteSchema } from "@lucidcms/core/types";
import { categoryKeySchema } from "./settings.js";

/** Room for the signed policy snapshot each decision carries. */
export const MAX_RECORD_BYTES = 1024 * 1024;

export const decisionInputSchema = z.strictObject({
	eventId: z.uuid(),
	consentId: z.uuid(),
	action: z.enum(["accept", "reject", "save", "update"]),
	categories: z.record(categoryKeySchema, z.boolean()),
	token: z
		.string()
		.max(MAX_RECORD_BYTES)
		.regex(/^[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]{43}$/),
});

export type DecisionInput = z.output<typeof decisionInputSchema>;

/** The export route's input and output: how many days back to read, and the file it returns. */
export const exportRecordsSchema = {
	body: undefined,
	params: undefined,
	query: z.object({ days: z.coerce.number().int().min(1).max(3650) }),
	response: z.object({ fileName: z.string(), csv: z.string() }),
} satisfies RouteSchema;
