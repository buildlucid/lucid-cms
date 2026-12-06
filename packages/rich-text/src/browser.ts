import type { CollectionDocument } from "@lucidcms/types";
import { generateJSON as tiptapGenerateJson } from "@tiptap/core";
import { extensions } from "./extensions/index.js";
import { renderRichTextHtml } from "./render.js";
import type { RichTextJson, RichTextRenderOptions } from "./types.js";
import { generatePlainText } from "./utils/text.js";

/**
 * Renders rich-text JSON to HTML in browser runtimes.
 * Pass the source document and sibling refs to resolve embedded content.
 *
 * @example
 * ```ts
 * const html = generateHtml(richTextValue, {
 *   document,
 *   refs,
 *   renderers: {
 *     paragraph: ({ children }) => `<p class="prose">${children}</p>`,
 *   },
 * });
 * ```
 */
export const generateHtml = <
	TDocument extends CollectionDocument = CollectionDocument,
>(
	json: RichTextJson,
	options?: RichTextRenderOptions<TDocument>,
): string => renderRichTextHtml(json, options);

/** Parses HTML into Lucid rich-text JSON in browser runtimes. */
export const generateJson = (html: string): RichTextJson => {
	return tiptapGenerateJson(html, extensions);
};

/** Extracts readable plain text from rich-text JSON in browser runtimes. */
export const generateText = (json: RichTextJson): string => {
	return generatePlainText(json);
};
