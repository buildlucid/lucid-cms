import z from "zod";

export const inputSchema = z.object({
	/** The storage adapter holding the file. */
	adapterKey: z.string().trim().min(1),
	/** The file's storage key. */
	key: z.string().trim().min(1),
});
