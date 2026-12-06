import { z } from "@lucidcms/core";
import { actorSchema } from "@lucidcms/core/toolkit";

export const inputSchema = z.object({
	index: z.string().min(1),
	/** Who queued the rebuild, recorded on its job. */
	actor: actorSchema,
});
export type TypesenseRebuildInput = z.input<typeof inputSchema>;
