import type { RichTextJson } from "@lucidcms/richtext";
import { generateText } from "@lucidcms/richtext/browser";

export const getRichTextPlainText = (value?: RichTextJson | null): string => {
	if (!value) return "";

	try {
		return generateText(value).trim();
	} catch {
		return "";
	}
};

export const getRichTextSummary = (value?: RichTextJson | null): string =>
	getRichTextPlainText(value).replace(/\s+/g, " ");
