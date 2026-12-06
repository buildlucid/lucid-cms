import z from "zod";
import { documentIdInput, writeInput, writeOutputSchema } from "../schema.js";

export const inputSchema = z.object({
	collectionKey: writeInput.collectionKey,
	documentId: documentIdInput,
	environment: z.string().trim().min(1).meta({
		description:
			"The environment to remove the document from, from lucid_collections_describe.",
	}),
	requestId: writeInput.requestId,
	request: writeInput.request,
});

export const outputSchema = writeOutputSchema;
