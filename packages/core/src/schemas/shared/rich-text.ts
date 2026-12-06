import type { RichTextJson } from "@lucidcms/richtext";
import { generateText } from "@lucidcms/richtext/server";
import z from "zod";

export const richTextJsonSchema = z
	.looseObject({
		type: z.literal("doc"),
		content: z.array(z.record(z.string(), z.unknown())).optional(),
	})
	.refine(
		(value) => {
			try {
				generateText(value as RichTextJson);
				return true;
			} catch {
				return false;
			}
		},
		{
			message: "Invalid rich text content.",
		},
	);
