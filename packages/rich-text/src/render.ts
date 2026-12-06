import type { CollectionDocument, DocumentRef, Refs } from "@lucidcms/types";
import type {
	Mark as ProseMirrorMark,
	Node as ProseMirrorNode,
} from "@tiptap/pm/model";
import type { MarkProps, NodeProps } from "@tiptap/static-renderer";
import { renderToHTMLString } from "@tiptap/static-renderer/pm/html-string";
import { mergeExtensions } from "./extensions/index.js";
import { renderLinkMark } from "./extensions/link/render.js";
import { renderMediaNode } from "./extensions/media/render.js";
import { renderMentionNode } from "./extensions/mention/render.js";
import { renderVariableNode } from "./extensions/variable/render.js";
import {
	type RichTextElement,
	type RichTextElementRenderer,
	type RichTextHydratedMedia,
	type RichTextJson,
	type RichTextRenderBrick,
	type RichTextRenderDocument,
	type RichTextRenderMark,
	type RichTextRenderOptions,
	richTextNodeNames,
} from "./types.js";
import {
	childrenToHtml,
	renderDefaultMark,
	renderDefaultNode,
	renderWithCallback,
} from "./utils/render-helpers.js";

type NodeRenderer = (
	props: NodeProps<ProseMirrorNode, string | string[]>,
) => string;
type MarkRenderer = (
	props: MarkProps<ProseMirrorMark, string | string[], ProseMirrorNode>,
) => string;

const scalarValue = (value: unknown): string | number | boolean | null =>
	typeof value === "string" ||
	typeof value === "number" ||
	typeof value === "boolean"
		? value
		: null;

const isDocumentReference = (value: unknown): value is DocumentRef =>
	typeof value === "object" &&
	value !== null &&
	"collectionKey" in value &&
	typeof value.collectionKey === "string" &&
	"id" in value &&
	typeof value.id === "number";

/**
 * Resolves a document node from the source document without duplicating the
 * referenced document in the rich-text JSON. The source document wins when a
 * node points to itself; other nodes resolve from its relation refs.
 */
const resolveDocumentNodeTarget = <TDocument extends CollectionDocument>(
	sourceDocument: TDocument | null,
	refs: Refs | undefined,
	collectionKey: unknown,
	documentId: unknown,
): RichTextRenderDocument<TDocument> | null => {
	if (typeof collectionKey !== "string" || typeof documentId !== "number") {
		return null;
	}

	if (
		sourceDocument?.collectionKey === collectionKey &&
		sourceDocument.id === documentId
	) {
		return sourceDocument;
	}

	for (const reference of refs?.documents ?? []) {
		if (
			isDocumentReference(reference) &&
			reference.collectionKey === collectionKey &&
			reference.id === documentId
		) {
			return reference;
		}
	}

	return null;
};

/** Builds the node and mark mappings used by the static HTML renderer. */
const createRenderMappings = <
	TDocument extends CollectionDocument = CollectionDocument,
>(props: {
	options?: RichTextRenderOptions<TDocument>;
	extensionNames: { nodes: string[]; marks: string[] };
}) => {
	const renderers = props.options?.renderers;
	const sourceDocument = props.options?.document ?? null;
	const refs = props.options?.refs;
	const embeddedBricks = new Map<string, RichTextRenderBrick<TDocument>>();
	for (const brick of sourceDocument?.bricks ?? []) {
		embeddedBricks.set(brick.ref, brick);
	}
	const nodeMapping: Record<string, NodeRenderer> = {};
	const markMapping: Record<string, MarkRenderer> = {};

	const addNode = <Element extends RichTextElement>(
		name: string,
		element: Element,
		renderer: RichTextElementRenderer<Element> | undefined,
	) => {
		if (!renderer && !renderers?.fallback) return;
		nodeMapping[name] = ({ node, children }) => {
			const nodeJson = node.toJSON() as RichTextJson;
			const childHtml = childrenToHtml(children);
			return renderWithCallback({
				renderer,
				fallback: renderers?.fallback,
				rendererProps: {
					element,
					node: nodeJson,
					children: childHtml,
					defaultHtml: renderDefaultNode({
						element,
						node: nodeJson,
						children: childHtml,
					}),
				},
			});
		};
	};

	addNode("doc", "root", renderers?.root);
	addNode("paragraph", "paragraph", renderers?.paragraph);
	if (
		renderers?.h1 ||
		renderers?.h2 ||
		renderers?.h3 ||
		renderers?.h4 ||
		renderers?.h5 ||
		renderers?.h6 ||
		renderers?.fallback
	) {
		nodeMapping.heading = ({ node, children }) => {
			const level = typeof node.attrs.level === "number" ? node.attrs.level : 1;
			const element = `h${Math.min(Math.max(level, 1), 6)}` as
				| "h1"
				| "h2"
				| "h3"
				| "h4"
				| "h5"
				| "h6";
			const nodeJson = node.toJSON() as RichTextJson;
			const childHtml = childrenToHtml(children);
			//* The runtime heading level selects the callback with the matching
			//* literal element type.
			const renderer = renderers?.[element] as
				| RichTextElementRenderer<typeof element>
				| undefined;
			return renderWithCallback({
				renderer,
				fallback: renderers?.fallback,
				rendererProps: {
					element,
					node: nodeJson,
					children: childHtml,
					defaultHtml: renderDefaultNode({
						element,
						node: nodeJson,
						children: childHtml,
					}),
				},
			});
		};
	}
	addNode("blockquote", "blockquote", renderers?.blockquote);
	addNode("bulletList", "bulletList", renderers?.bulletList);
	addNode("orderedList", "orderedList", renderers?.orderedList);
	addNode("listItem", "listItem", renderers?.listItem);
	addNode("codeBlock", "codeBlock", renderers?.codeBlock);
	addNode("hardBreak", "hardBreak", renderers?.hardBreak);
	addNode("horizontalRule", "horizontalRule", renderers?.horizontalRule);
	addNode("text", "text", renderers?.text);

	nodeMapping[richTextNodeNames.document] = ({ node, children }) => {
		const nodeJson = node.toJSON() as RichTextJson;
		// Content API responses fill the document in; otherwise it comes from the source document's refs.
		const document =
			(node.attrs.document as RichTextRenderDocument<TDocument> | null) ??
			resolveDocumentNodeTarget(
				sourceDocument,
				refs,
				node.attrs.collectionKey,
				node.attrs.documentId,
			);
		return renderWithCallback({
			renderer: renderers?.document,
			fallback: renderers?.fallback,
			rendererProps: {
				element: "document",
				node: nodeJson,
				children: childrenToHtml(children),
				defaultHtml: "",
				document,
			},
		});
	};
	nodeMapping[richTextNodeNames.media] = ({ node, children }) => {
		const nodeJson = node.toJSON() as RichTextJson;
		const media = (node.attrs.media as RichTextHydratedMedia | null) ?? null;
		return renderWithCallback({
			renderer: renderers?.media,
			fallback: renderers?.fallback,
			rendererProps: {
				element: "media",
				node: nodeJson,
				children: childrenToHtml(children),
				defaultHtml: renderMediaNode(media),
				media,
			},
		});
	};
	nodeMapping[richTextNodeNames.variable] = ({ node, children }) => {
		const nodeJson = node.toJSON() as RichTextJson;
		const value = scalarValue(node.attrs.value);
		return renderWithCallback({
			renderer: renderers?.variable,
			fallback: renderers?.fallback,
			rendererProps: {
				element: "variable",
				node: nodeJson,
				children: childrenToHtml(children),
				defaultHtml: renderVariableNode(value),
				value,
			},
		});
	};
	nodeMapping[richTextNodeNames.embeddedBrick] = ({ node, children }) => {
		const nodeJson = node.toJSON() as RichTextJson;
		const ref = node.attrs.ref;
		// Content API responses fill the brick in; otherwise it comes from the source document's bricks.
		const brick =
			(node.attrs.brick as RichTextRenderBrick<TDocument> | null) ??
			(typeof ref === "string" ? (embeddedBricks.get(ref) ?? null) : null);
		return renderWithCallback({
			renderer: renderers?.brick,
			fallback: renderers?.fallback,
			rendererProps: {
				element: "brick",
				node: nodeJson,
				children: childrenToHtml(children),
				defaultHtml: "",
				brick,
			},
		});
	};

	nodeMapping[richTextNodeNames.mention] = ({ node, children }) => {
		const nodeJson = node.toJSON() as RichTextJson;
		const userId =
			typeof node.attrs.userId === "number" ? node.attrs.userId : null;
		const label =
			typeof node.attrs.label === "string" ? node.attrs.label : null;
		return renderWithCallback({
			renderer: renderers?.mention,
			fallback: renderers?.fallback,
			rendererProps: {
				element: "mention",
				node: nodeJson,
				children: childrenToHtml(children),
				defaultHtml: renderMentionNode({ userId, label }),
				userId,
				label,
			},
		});
	};

	const addMark = <Element extends RichTextElement>(
		name: string,
		element: Element,
		renderer: RichTextElementRenderer<Element> | undefined,
	) => {
		if (!renderer && !renderers?.fallback) return;
		markMapping[name] = ({ mark, node, children }) => {
			const childHtml = childrenToHtml(children);
			return renderWithCallback({
				renderer,
				fallback: renderers?.fallback,
				rendererProps: {
					element,
					node: node.toJSON() as RichTextJson,
					mark: mark.toJSON() as RichTextRenderMark,
					children: childHtml,
					defaultHtml: renderDefaultMark({ element, children: childHtml }),
				},
			});
		};
	};

	addMark("bold", "bold", renderers?.bold);
	addMark("italic", "italic", renderers?.italic);
	addMark("strike", "strike", renderers?.strike);
	addMark("underline", "underline", renderers?.underline);
	addMark("code", "code", renderers?.code);
	markMapping.link = ({ mark, node, children }) => {
		const childHtml = childrenToHtml(children);
		return renderWithCallback({
			renderer: renderers?.link,
			fallback: renderers?.fallback,
			rendererProps: {
				element: "link",
				node: node.toJSON() as RichTextJson,
				mark: mark.toJSON() as RichTextRenderMark,
				children: childHtml,
				defaultHtml: renderLinkMark({
					attrs: mark.attrs,
					children: childHtml,
				}),
			},
		});
	};

	if (renderers?.fallback) {
		for (const name of props.extensionNames.nodes) {
			if (nodeMapping[name]) continue;
			nodeMapping[name] = ({ node, children }) => {
				const nodeJson = node.toJSON() as RichTextJson;
				const childHtml = childrenToHtml(children);
				return (
					renderers.fallback?.({
						element: name,
						node: nodeJson,
						children: childHtml,
						defaultHtml: "",
					}) ?? ""
				);
			};
		}
		for (const name of props.extensionNames.marks) {
			if (markMapping[name]) continue;
			markMapping[name] = ({ mark, node, children }) => {
				const childHtml = childrenToHtml(children);
				return (
					renderers.fallback?.({
						element: name,
						node: node.toJSON() as RichTextJson,
						mark: mark.toJSON() as RichTextRenderMark,
						children: childHtml,
						defaultHtml: childHtml,
					}) ?? childHtml
				);
			};
		}
	}

	return { nodeMapping, markMapping };
};

/** Renders rich-text JSON using its hydrated node values. */
export const renderRichTextHtml = <
	TDocument extends CollectionDocument = CollectionDocument,
>(
	json: RichTextJson,
	options?: RichTextRenderOptions<TDocument>,
): string => {
	const extensions = mergeExtensions(options?.extensions);
	const mappings = createRenderMappings({
		options,
		extensionNames: {
			nodes: extensions
				.filter((extension) => extension.type === "node")
				.map((extension) => extension.name),
			marks: extensions
				.filter((extension) => extension.type === "mark")
				.map((extension) => extension.name),
		},
	});

	return renderToHTMLString({
		content: json,
		extensions,
		options: mappings,
	});
};
