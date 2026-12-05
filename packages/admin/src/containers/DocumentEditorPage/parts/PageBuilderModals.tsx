import { useNavigate } from "@solidjs/router";
import type { Collection } from "@types";
import { type Component, createMemo, createSignal, Show } from "solid-js";
import CreateUpdateMediaDrawer from "@/components/CreateUpdateMediaDrawer/CreateUpdateMediaDrawer";
import DeleteDocumentModal from "@/components/DeleteDocumentModal/DeleteDocumentModal";
import DocumentProposeModal from "@/components/DocumentProposeModal/DocumentProposeModal";
import DocumentPublishModal from "@/components/DocumentPublishModal/DocumentPublishModal";
import DocumentRequestModal from "@/components/DocumentRequestModal/DocumentRequestModal";
import DocumentSelectDrawer from "@/components/DocumentSelectDrawer/DocumentSelectDrawer";
import DocumentUnpublishModal from "@/components/DocumentUnpublishModal/DocumentUnpublishModal";
import DuplicateDocumentModal from "@/components/DuplicateDocumentModal/DuplicateDocumentModal";
import EmailSelectDrawer from "@/components/EmailSelectDrawer/EmailSelectDrawer";
import EmbeddedBrickEditDrawer from "@/components/EmbeddedBrickEditDrawer/EmbeddedBrickEditDrawer";
import ExportModal from "@/components/ExportModal/ExportModal";
import LinkSelectModal from "@/components/LinkSelectModal/LinkSelectModal";
import MediaSelectDrawer from "@/components/MediaSelectDrawer/MediaSelectDrawer";
import NavigationGuardModal from "@/components/NavigationGuardModal/NavigationGuardModal";
import RestoreRevisionModal from "@/components/RestoreRevisionModal/RestoreRevisionModal";
import RichTextVariableSelectDrawer from "@/components/RichTextVariableSelectDrawer/RichTextVariableSelectDrawer";
import TranslateModal from "@/components/TranslateModal/TranslateModal";
import UserSelectDrawer from "@/components/UserSelectDrawer/UserSelectDrawer";
import type { UseDocumentMutations } from "@/hooks/useDocumentMutations/useDocumentMutations";
import type { UseDocumentState } from "@/hooks/useDocumentState/useDocumentState";
import type { UseDocumentUIState } from "@/hooks/useDocumentUIState/useDocumentUIState";
import type { UseNavigationGuard } from "@/hooks/useNavigationGuard/useNavigationGuard";
import brickStore from "@/store/brickStore/brickStore";
import pageBuilderModalsStore from "@/store/pageBuilderModalsStore/pageBuilderModalsStore";
import T from "@/translations";
import brickHelpers from "@/utils/brick-helpers";
import { getDocumentRoute } from "@/utils/route-helpers";

export const PageBuilderModals: Component<{
	hooks: {
		mutations: UseDocumentMutations;
		state: UseDocumentState;
		uiState: UseDocumentUIState;
		navigationGuard?: UseNavigationGuard;
	};
	/** What the document is called, eg. for the title of a request proposing changes to it. */
	documentLabel: string;
}> = (props) => {
	// ----------------------------------
	// State & Hooks
	const navigate = useNavigate();
	const [mediaUploadParentFolderId] = createSignal<number | undefined>(
		undefined,
	);

	// ----------------------------------
	// Memos
	const exportSelect = createMemo(() => {
		const id = props.hooks.state.document()?.id;
		if (id === undefined) return undefined;
		return {
			documents: [
				{ collectionKey: props.hooks.state.collectionKey(), ids: [id] },
			],
		};
	});
	const translateDocumentIds = createMemo(() => {
		const id = props.hooks.state.document()?.id;
		return id === undefined ? [] : [id];
	});
	const mediaSelectModal = createMemo(() =>
		pageBuilderModalsStore.getModal("mediaSelect"),
	);
	const mediaUploadModal = createMemo(() =>
		pageBuilderModalsStore.getModal("mediaUpload"),
	);
	const documentSelectModal = createMemo(() =>
		pageBuilderModalsStore.getModal("documentSelect"),
	);
	const richTextVariableSelectModal = createMemo(() =>
		pageBuilderModalsStore.getModal("richTextVariableSelect"),
	);
	const embeddedBrickEditModal = createMemo(() =>
		pageBuilderModalsStore.getModal("embeddedBrickEdit"),
	);
	const nestedPanelZIndex = createMemo(() =>
		pageBuilderModalsStore.get.parent
			? (() => {
					const data = pageBuilderModalsStore.get.parent?.data;
					return data && "zIndex" in data && typeof data.zIndex === "number"
						? data.zIndex + 4
						: 44;
				})()
			: undefined,
	);
	const mediaUploadAccept = createMemo(() => {
		const data = mediaUploadModal()?.data;
		if (!data) return undefined;
		const extensions = data.extensions
			?.split(",")
			.map((extension) => extension.trim().replace(/^\./, ""))
			.filter(Boolean);
		if (extensions?.length) {
			return extensions.map((extension) => `.${extension}`).join(",");
		}
		const types = data.types?.length
			? data.types
			: data.type
				? [data.type]
				: [];
		return types.length
			? Array.from(new Set(types))
					.map((type) => `${type}/*`)
					.join(",")
			: undefined;
	});
	const userSelectModal = createMemo(() =>
		pageBuilderModalsStore.getModal("userSelect"),
	);
	const emailSelectModal = createMemo(() =>
		pageBuilderModalsStore.getModal("emailSelect"),
	);
	const linkSelectModal = createMemo(() =>
		pageBuilderModalsStore.getModal("linkSelect"),
	);

	// ----------------------------------
	// Functions
	const resetRequestState = () => {
		props.hooks.uiState.setPublishOpen(false);
		props.hooks.uiState.setPublishTarget(null);
		props.hooks.uiState.setPublishAction(null);
	};
	//* the version type rather than its ID, as each save of latest makes a new version
	const editorIdentity = () => {
		const document = props.hooks.state.document();
		return `${props.hooks.state.collectionKey()}:${document?.id}:${document?.version}`;
	};

	// ----------------------------------
	// Render
	return (
		<>
			<Show when={props.hooks.navigationGuard}>
				{(navigationGuard) => (
					<NavigationGuardModal state={navigationGuard()} />
				)}
			</Show>
			<MediaSelectDrawer
				state={{
					open: mediaSelectModal() !== undefined,
					setOpen: () => pageBuilderModalsStore.close("mediaSelect"),
					zIndex: mediaSelectModal()?.data.zIndex ?? nestedPanelZIndex(),
					extensions: mediaSelectModal()?.data.extensions,
					type: mediaSelectModal()?.data.type,
					types: mediaSelectModal()?.data.types,
					width: mediaSelectModal()?.data.width,
					height: mediaSelectModal()?.data.height,
					multiple: mediaSelectModal()?.data.multiple,
					selected: mediaSelectModal()?.data.selected,
					selectedRefs: mediaSelectModal()?.data.selectedRefs,
				}}
				callbacks={{
					onSelect: (selection) =>
						pageBuilderModalsStore.triggerAndClose("mediaSelect", selection),
				}}
			/>
			<DocumentSelectDrawer
				state={{
					open: documentSelectModal() !== undefined,
					setOpen: () => pageBuilderModalsStore.close("documentSelect"),
					collectionKeys: documentSelectModal()?.data.collectionKeys,
					multiple: documentSelectModal()?.data.multiple,
					selected: documentSelectModal()?.data.selected,
					selectedRefs: documentSelectModal()?.data.selectedRefs,
					excludeDocument: documentSelectModal()?.data.excludeDocument,
					zIndex: documentSelectModal()?.data.zIndex ?? nestedPanelZIndex(),
				}}
				callbacks={{
					onSelect: (selection) =>
						pageBuilderModalsStore.triggerAndClose("documentSelect", selection),
				}}
			/>
			<RichTextVariableSelectDrawer
				state={{
					open: richTextVariableSelectModal() !== undefined,
					setOpen: () => pageBuilderModalsStore.close("richTextVariableSelect"),
					zIndex:
						richTextVariableSelectModal()?.data.zIndex ?? nestedPanelZIndex(),
					collectionKeys:
						richTextVariableSelectModal()?.data.collectionKeys ?? [],
					userFields: richTextVariableSelectModal()?.data.userFields ?? [],
					selected: richTextVariableSelectModal()?.data.selected,
					selectedDocumentRef:
						richTextVariableSelectModal()?.data.selectedDocumentRef,
					selectedUserRef: richTextVariableSelectModal()?.data.selectedUserRef,
				}}
				callbacks={{
					onSelect: (selection) =>
						pageBuilderModalsStore.triggerAndClose(
							"richTextVariableSelect",
							selection,
						),
				}}
			/>
			<EmbeddedBrickEditDrawer
				state={{
					open: embeddedBrickEditModal() !== undefined,
					setOpen: () => pageBuilderModalsStore.close("embeddedBrickEdit"),
					brickRef: embeddedBrickEditModal()?.data.brickRef,
					locale: embeddedBrickEditModal()?.data.locale,
					zIndex: embeddedBrickEditModal()?.data.zIndex ?? nestedPanelZIndex(),
				}}
				collection={props.hooks.state.collection()}
				documentId={props.hooks.state.document()?.id}
			/>
			<UserSelectDrawer
				state={{
					open: userSelectModal() !== undefined,
					setOpen: () => pageBuilderModalsStore.close("userSelect"),
					zIndex: nestedPanelZIndex(),
					multiple: userSelectModal()?.data.multiple,
					selected: userSelectModal()?.data.selected,
					selectedRefs: userSelectModal()?.data.selectedRefs,
				}}
				callbacks={{
					onSelect: (selection) =>
						pageBuilderModalsStore.triggerAndClose("userSelect", selection),
				}}
			/>
			<EmailSelectDrawer
				state={{
					open: emailSelectModal() !== undefined,
					setOpen: () => pageBuilderModalsStore.close("emailSelect"),
					zIndex: nestedPanelZIndex(),
					multiple: emailSelectModal()?.data.multiple,
					maxItems: emailSelectModal()?.data.maxItems,
					allowInternal: emailSelectModal()?.data.allowInternal,
					selected: emailSelectModal()?.data.selected,
					selectedRefs: emailSelectModal()?.data.selectedRefs,
				}}
				callbacks={{
					onSelect: (selection) =>
						pageBuilderModalsStore.triggerAndClose("emailSelect", selection),
				}}
			/>
			<LinkSelectModal
				state={{
					open: linkSelectModal() !== undefined,
					setOpen: () => pageBuilderModalsStore.close("linkSelect"),
					selectedLink: linkSelectModal()?.data.selectedLink ?? null,
				}}
				callbacks={{
					onSelect: (link) =>
						pageBuilderModalsStore.triggerAndClose("linkSelect", link),
				}}
			/>
			<CreateUpdateMediaDrawer
				state={{
					open: mediaUploadModal() !== undefined,
					setOpen: () => pageBuilderModalsStore.close("mediaUpload"),
					parentFolderId: mediaUploadParentFolderId,
					accept: mediaUploadAccept(),
					zIndex: mediaUploadModal()?.data.zIndex ?? nestedPanelZIndex(),
				}}
				callbacks={{
					onSuccess: (media) =>
						pageBuilderModalsStore.triggerAndClose("mediaUpload", media),
				}}
			/>
			<DeleteDocumentModal
				id={props.hooks.state.document()?.id}
				state={{
					open: props.hooks.uiState.getDeleteOpen(),
					setOpen: props.hooks.uiState.setDeleteOpen,
				}}
				collection={props.hooks.state.collectionQuery?.data?.data as Collection}
				callbacks={{
					onSuccess: () => {
						navigate(
							`/admin/collections/${props.hooks.state.collectionQuery.data?.data.key}`,
						);
					},
				}}
			/>
			<DuplicateDocumentModal
				id={props.hooks.state.document()?.id}
				state={{
					open: props.hooks.uiState.getDuplicateOpen(),
					setOpen: props.hooks.uiState.setDuplicateOpen,
				}}
				collection={props.hooks.state.collectionQuery?.data?.data as Collection}
			/>
			<TranslateModal
				open={props.hooks.uiState.getTranslateOpen()}
				onOpenChange={props.hooks.uiState.setTranslateOpen}
				collection={props.hooks.state.collection()}
				documentIds={translateDocumentIds()}
				editor={
					props.hooks.uiState.hasSavePermission()
						? {
								content: () => ({
									bricks: brickHelpers.getUpsertBricks(),
									fields: brickHelpers.getCollectionPseudoBrickFields(),
								}),
								identity: editorIdentity,
								//* only into the collection, document and version the translation was made from
								onFill: (changes, submitted) => {
									if (submitted.identity !== editorIdentity()) return;
									brickStore.get.applyTranslations(changes, submitted.content);
								},
							}
						: undefined
				}
			/>
			<ExportModal
				open={props.hooks.uiState.getExportOpen()}
				onOpenChange={props.hooks.uiState.setExportOpen}
				select={exportSelect()}
				title={T()("transfer.export.title.single", {
					name: props.hooks.state.collectionSingularName(),
				})}
				fileName={`${props.hooks.state.collectionSingularName()}-${props.hooks.state.document()?.id ?? ""}`}
				unsaved={props.hooks.state.isDocumentMutated()}
			/>
			<RestoreRevisionModal
				versionId={props.hooks.uiState.getRestoreRevisionVersionId}
				latestAccess={props.hooks.uiState.latestAccess()}
				state={{
					open: props.hooks.uiState.getRestoreRevisionOpen(),
					setOpen: props.hooks.uiState.setRestoreRevisionOpen,
				}}
				loading={props.hooks.mutations.restoreRevision.action.isPending}
				error={props.hooks.mutations.restoreRevision.errors()?.message}
				callbacks={{
					onConfirm: async (versionId, request) => {
						await props.hooks.mutations.restoreRevisionAction(
							versionId,
							request,
						);
						props.hooks.uiState.setRestoreRevisionOpen(false);
						props.hooks.uiState.setRestoreRevisionVersionId(null);
					},
					onCancel: () => {
						props.hooks.uiState.setRestoreRevisionOpen(false);
						props.hooks.uiState.setRestoreRevisionVersionId(null);
						props.hooks.mutations.restoreRevision.reset();
					},
				}}
			/>
			<DocumentRequestModal
				open={props.hooks.uiState.getDocumentRequestOpen()}
				setOpen={(open) => {
					props.hooks.uiState.setDocumentRequestOpen(open);
					if (
						!open &&
						!props.hooks.mutations.requestDocumentMutation.action.isPending
					) {
						props.hooks.mutations.requestDocumentMutation.reset();
					}
				}}
				collectionName={props.hooks.state.collectionSingularName()}
				loading={props.hooks.mutations.requestDocumentMutation.action.isPending}
				error={props.hooks.mutations.requestDocumentMutation.errors()?.message}
				onConfirm={props.hooks.mutations.requestDocumentAction}
			/>
			<Show when={props.hooks.state.documentId()}>
				{(documentId) => (
					<>
						<DocumentProposeModal
							open={props.hooks.uiState.getProposeOpen()}
							setOpen={(open) => {
								props.hooks.uiState.setProposeOpen(open);
								if (
									!open &&
									!props.hooks.mutations.proposeMutation.action.isPending
								) {
									props.hooks.mutations.proposeMutation.reset();
								}
							}}
							document={{
								collectionKey: props.hooks.state.collectionKey(),
								documentId: documentId(),
							}}
							documentLabel={props.documentLabel}
							loading={props.hooks.mutations.proposeMutation.action.isPending}
							error={props.hooks.mutations.proposeMutation.errors()?.message}
							onConfirm={props.hooks.mutations.proposeDocumentAction}
						/>
						<DocumentUnpublishModal
							open={props.hooks.uiState.getUnpublishOpen()}
							setOpen={props.hooks.uiState.setUnpublishOpen}
							collection={props.hooks.state.collection()}
							document={{
								collectionKey: props.hooks.state.collectionKey(),
								documentId: documentId(),
							}}
							target={props.hooks.uiState.unpublishTarget()}
							onSuccess={() =>
								navigate(
									getDocumentRoute("edit", {
										collectionKey: props.hooks.state.collectionKey(),
										documentId: documentId(),
									}),
								)
							}
						/>
						<DocumentPublishModal
							open={props.hooks.uiState.getPublishOpen()}
							setOpen={(open) => {
								if (open) return;
								resetRequestState();
								props.hooks.mutations.publishMutation.reset();
							}}
							target={props.hooks.uiState.getPublishTarget()}
							action={props.hooks.uiState.getPublishAction() ?? "compose"}
							collection={props.hooks.state.collection()}
							document={{
								collectionKey: props.hooks.state.collectionKey(),
								documentId: documentId(),
							}}
							source="latest"
							publish={{
								loading: props.hooks.mutations.publishMutation.action.isPending,
								error: props.hooks.mutations.publishMutation.errors()?.message,
								onConfirm: async (target) => {
									try {
										await props.hooks.mutations.publishDocumentAction(target);
										resetRequestState();
									} catch {
										//* the modal shows the publish error
									}
								},
							}}
						/>
					</>
				)}
			</Show>
		</>
	);
};
