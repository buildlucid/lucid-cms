import z from "zod";

export const inputSchema = z.object({
	/** Generation type. Text models serve `generateText` and `generateObject`. */
	type: z.enum(["text", "image", "audio"]),
});
