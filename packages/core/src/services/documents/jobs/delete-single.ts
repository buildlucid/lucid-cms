import z from "zod";
import defineJob from "../../../libs/jobs/define-job.js";
import { LucidError } from "../../../utils/errors/index.js";
import deleteDocument from "../delete-single-permanently.js";

const input = z.object({
	id: z.number().int().positive(),
	collectionKey: z.string().min(1),
	userId: z.number().int().positive().nullable(),
});

/**
 * Permanently deletes a document left in the bin past its retention. The deletion checks again
 * once it holds the document, as it may have been restored, binned again or deleted since the job
 * was queued.
 */
export const deleteDocumentJob = defineJob({
	key: "core:delete-document",
	version: 1,
	input,
	handler: async ({ context, input }) => {
		const result = await deleteDocument(context, {
			...input,
			binnedBefore: new Date(
				Date.now() -
					context.config.retention.deletedDocuments * 24 * 60 * 60 * 1000,
			).toISOString(),
		});
		if (result.error) throw new LucidError(result.error);
	},
	describe: ({ input: { id, collectionKey } }) => ({
		documentId: id,
		collectionKey,
	}),
});
