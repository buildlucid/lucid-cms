import {
	LucidDocument,
	LucidEmbeddedBrick,
	LucidMedia,
	LucidVariable,
} from "@lucidcms/richtext";
import type { JSX } from "@solidjs/web";
import type { Editor } from "@tiptap/core";
import {
	children,
	createRoot,
	createSignal,
	getOwner,
	type Owner,
	runWithOwner,
	untrack,
} from "solid-js";
import T from "@/translations";
import helpers from "@/utils/helpers";
import {
	getRichTextVariableAttrs,
	isRichTextUserVariableField,
} from "./helpers";
import DocumentNodeView from "./parts/DocumentNodeView";
import EmbeddedBrickNodeView from "./parts/EmbeddedBrickNodeView";
import MediaNodeView from "./parts/MediaNodeView";
import VariableNodeView from "./parts/VariableNodeView";
import type { RichTextOptions } from "./types";
import { getBrickPreviewFields } from "./utils/brick-preview-helpers";

/**
 * Creates a Solid root under the editor's owner for a Tiptap node view. Tiptap may create it inside
 * an effect.
 */
const renderNodeView = (owner: Owner | null, view: () => JSX.Element) =>
	runWithOwner(owner, () =>
		createRoot((dispose) => {
			//* resolved, as dev builds wrap components so they return an accessor
			const dom = children(view)();

			if (!(dom instanceof HTMLElement)) {
				dispose();
				throw new Error(
					"Rich-text node views must render an HTML element root.",
				);
			}

			//* Tiptap owns the root element's placement; Solid continues to own its subtree.
			return { dom, destroy: dispose };
		}),
	);

const getHydratedVariableText = (value: unknown): string => {
	if (typeof value === "string" || typeof value === "number") {
		return String(value);
	}
	if (typeof value === "boolean") {
		return value ? T()("common.yes") : T()("common.no");
	}
	return "";
};

const removeNode = (
	editor: Editor,
	getPos: () => number | undefined,
	nodeSize: number,
) => {
	const position = getPos();
	if (typeof position !== "number") return;
	editor.view.dispatch(
		editor.view.state.tr.delete(position, position + nodeSize),
	);
};

/** Builds editor node views for Lucid reference nodes. Call it where the editor is created. */
export const createRichTextNodeViewExtensions = (options?: RichTextOptions) => {
	const owner = getOwner();

	return [
		LucidMedia.extend({
			addNodeView() {
				return ({ node, editor, getPos }) => {
					const mediaId = node.attrs.mediaId;
					const reference =
						typeof mediaId === "number"
							? untrack(() => options?.references?.media?.(mediaId))
							: undefined;

					return renderNodeView(owner, () => (
						<MediaNodeView
							mediaId={mediaId}
							reference={reference}
							locale={options?.locale}
							isEditable={() =>
								editor.isEditable && options?.referenceControls !== false
							}
							getPos={getPos}
							setMediaId={(position, nextId) => {
								editor.view.dispatch(
									editor.view.state.tr.setNodeMarkup(position, undefined, {
										mediaId: nextId,
										media: null,
									}),
								);
							}}
							remove={() => removeNode(editor, getPos, node.nodeSize)}
							selectMedia={options?.callbacks?.selectMedia}
							errors={() =>
								options?.validation?.getReferenceErrors?.({
									type: "rich-text-media",
									mediaId,
								}) ?? []
							}
						/>
					));
				};
			},
		}),
		LucidDocument.extend({
			addNodeView() {
				return ({ node, editor, getPos }) => {
					const [currentNode, setCurrentNode] = createSignal(node);
					const attrs = () => currentNode().attrs;
					const reference = () => {
						const { collectionKey, documentId } = attrs();
						return typeof collectionKey === "string" &&
							typeof documentId === "number"
							? untrack(() =>
									options?.references?.document?.(collectionKey, documentId),
								)
							: undefined;
					};
					const nodeView = renderNodeView(owner, () => (
						<DocumentNodeView
							collectionKey={attrs().collectionKey}
							documentId={attrs().documentId}
							reference={reference()}
							collections={options?.documentCollections ?? []}
							locale={options?.locale}
							isEditable={() =>
								editor.isEditable && options?.referenceControls !== false
							}
							getPos={getPos}
							setDocument={(position, document) => {
								editor.view.dispatch(
									editor.view.state.tr.setNodeMarkup(position, undefined, {
										collectionKey: document.collectionKey,
										documentId: document.id,
									}),
								);
							}}
							remove={() => removeNode(editor, getPos, currentNode().nodeSize)}
							selectDocument={options?.callbacks?.selectDocument}
							errors={() => {
								const { collectionKey, documentId } = attrs();
								return typeof collectionKey === "string" &&
									typeof documentId === "number"
									? (options?.validation?.getReferenceErrors?.({
											type: "rich-text-document",
											collectionKey,
											documentId,
										}) ?? [])
									: [];
							}}
						/>
					));

					return {
						...nodeView,
						update: (nextNode) => {
							if (nextNode.type !== node.type) return false;
							setCurrentNode(nextNode);
							return true;
						},
					};
				};
			},
		}),
		LucidVariable.extend({
			addNodeView() {
				return ({ node, editor, getPos }) => {
					const [currentNode, setCurrentNode] = createSignal(node);
					const attrs = () => currentNode().attrs;
					const reference = () => {
						const { source, collectionKey, documentId, userId } = attrs();
						if (
							source === "document" &&
							typeof collectionKey === "string" &&
							typeof documentId === "number"
						) {
							return untrack(() =>
								options?.references?.document?.(collectionKey, documentId),
							);
						}
						if (source === "user" && typeof userId === "number") {
							return untrack(() => options?.references?.user?.(userId));
						}
						return undefined;
					};

					const nodeView = renderNodeView(owner, () => (
						<VariableNodeView
							source={attrs().source}
							collectionKey={attrs().collectionKey}
							documentId={attrs().documentId}
							userId={attrs().userId}
							fieldKey={attrs().fieldKey}
							value={getHydratedVariableText(attrs().value)}
							available={reference() !== undefined}
							isEditable={() =>
								editor.isEditable && options?.referenceControls !== false
							}
							getPos={getPos}
							setSelection={(position, selection) => {
								editor.view.dispatch(
									editor.view.state.tr.setNodeMarkup(
										position,
										undefined,
										getRichTextVariableAttrs(selection, options?.locale),
									),
								);
							}}
							selectVariable={options?.callbacks?.selectVariable}
							errors={() => {
								const { source, collectionKey, documentId, userId, fieldKey } =
									attrs();
								if (
									source === "document" &&
									typeof collectionKey === "string" &&
									typeof documentId === "number" &&
									typeof fieldKey === "string"
								) {
									return (
										options?.validation?.getReferenceErrors?.({
											type: "rich-text-variable",
											source,
											collectionKey,
											documentId,
											fieldKey,
										}) ?? []
									);
								}
								if (
									source === "user" &&
									typeof userId === "number" &&
									isRichTextUserVariableField(fieldKey)
								) {
									return (
										options?.validation?.getReferenceErrors?.({
											type: "rich-text-variable",
											source,
											userId,
											fieldKey,
										}) ?? []
									);
								}
								return [];
							}}
						/>
					));

					return {
						...nodeView,
						update: (nextNode) => {
							if (nextNode.type !== node.type) return false;
							setCurrentNode(nextNode);
							return true;
						},
					};
				};
			},
		}),
		LucidEmbeddedBrick.extend({
			addNodeView() {
				return ({ node, editor, getPos }) => {
					const refValue = node.attrs.ref;
					const brick = () =>
						typeof refValue === "string"
							? options?.references?.embeddedBrick?.(refValue)
							: undefined;
					const config = () =>
						options?.embeddedBrickConfigs?.find(
							(item) => item.key === brick()?.key,
						);
					const available = () =>
						brick() !== undefined && config() !== undefined;
					const label = () =>
						available()
							? helpers.getLocaleValue({
									value: config()?.details.label,
									fallback: brick()?.key,
								})
							: "";
					const summary = () =>
						available()
							? helpers.getLocaleValue({
									value: config()?.details.description,
								})
							: "";
					const previewFields = () =>
						getBrickPreviewFields({
							config: config(),
							fields: brick()?.fields,
							contentLocale: options?.locale ?? "",
							collectionLocalized: options?.collectionLocalized === true,
						});

					return renderNodeView(owner, () => (
						<EmbeddedBrickNodeView
							refValue={refValue}
							available={available()}
							label={label()}
							brickKey={brick()?.key}
							summary={summary()}
							previewFields={previewFields()}
							isEditable={() =>
								editor.isEditable && options?.referenceControls !== false
							}
							remove={() => removeNode(editor, getPos, node.nodeSize)}
							editEmbeddedBrick={options?.callbacks?.editEmbeddedBrick}
							errors={() =>
								typeof refValue === "string"
									? (options?.validation?.getReferenceErrors?.({
											type: "rich-text-embedded-brick",
											ref: refValue,
										}) ?? [])
									: []
							}
						/>
					));
				};
			},
		}),
	];
};
