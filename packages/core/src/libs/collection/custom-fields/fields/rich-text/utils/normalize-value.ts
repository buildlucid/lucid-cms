import { isAllowedLinkHref, type RichTextJson } from "@lucidcms/richtext";

/** Removes derived render data and disallowed URLs while preserving reference IDs. */
const normalizeRichTextValue = (node: RichTextJson): RichTextJson => {
	const attrs = { ...node.attrs };

	if (node.type === "lucidDocument") delete attrs.document;
	if (node.type === "lucidMedia") delete attrs.media;
	if (node.type === "lucidVariable") delete attrs.value;
	if (node.type === "lucidEmbeddedBrick") delete attrs.brick;

	return {
		...node,
		...(node.attrs ? { attrs } : {}),
		...(node.content
			? { content: node.content.map(normalizeRichTextValue) }
			: {}),
		...(node.marks
			? {
					marks: node.marks.map((mark) => {
						if (mark.type !== "link") return mark;

						const href = mark.attrs?.href;
						//* Resolve document URLs on read. Store validated URLs for external links.
						if (
							mark.attrs?.kind !== "document" &&
							(typeof href !== "string" || isAllowedLinkHref(href))
						) {
							return mark;
						}

						const markAttrs = { ...mark.attrs };
						delete markAttrs.href;
						return { ...mark, attrs: markAttrs };
					}),
				}
			: {}),
	};
};

export default normalizeRichTextValue;
