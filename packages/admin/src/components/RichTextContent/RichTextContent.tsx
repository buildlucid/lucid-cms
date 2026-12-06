import type { RichTextJson } from "@lucidcms/richtext";
import { generateHtml } from "@lucidcms/richtext/browser";
import classnames from "classnames";
import DOMPurify from "dompurify";
import { type Component, createMemo } from "solid-js";

const RichTextContent: Component<{
	value: RichTextJson;
	class?: string;
}> = (props) => {
	const html = createMemo(() => {
		try {
			return DOMPurify.sanitize(generateHtml(props.value));
		} catch {
			return "";
		}
	});

	return (
		<div
			class={classnames("rich-text-content", props.class)}
			innerHTML={html()}
		/>
	);
};

export default RichTextContent;
