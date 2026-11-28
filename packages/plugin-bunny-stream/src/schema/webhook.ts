import { z } from "@lucidcms/core";

/** The parts of a Bunny Stream webhook Lucid reads. */
export const webhookEventSchema = z.object({
	VideoLibraryId: z.union([z.number(), z.string()]),
	VideoGuid: z.string(),
});
