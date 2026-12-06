import type { RichTextJson } from "@lucidcms/richtext";
import { generateHtml } from "@lucidcms/richtext/server";
import { type Markup, safe } from "@lucidkiln/core";
import isRecord from "../utils/is-record.js";

/** Renders rich text fields or nodes as HTML; loop over `content` to render embedded bricks (`attrs.brick`) and linked documents (`attrs.document`) with templates, passing other nodes here. */
const richText = (node: RichTextJson | null | undefined): Markup =>
	isRecord(node) ? safe(generateHtml(node)) : safe("");

export default richText;
