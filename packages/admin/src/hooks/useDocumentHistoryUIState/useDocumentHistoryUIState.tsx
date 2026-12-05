import type { Collection, DocumentVersionType } from "@types";
import { type Accessor, createMemo, createSignal } from "solid-js";
import type api from "@/services/api";
import type { LatestAccess } from "@/utils/requests";
import type { UseDocumentUIState } from "../useDocumentUIState/useDocumentUIState";

export function useDocumentHistoryUIState(props: {
	collectionQuery: ReturnType<typeof api.collections.useGetSingle>;
	collection: Accessor<Collection | undefined>;
}): UseDocumentUIState {
	const [getDeleteOpen, setDeleteOpen] = createSignal(false);
	const [getUnpublishOpen, setUnpublishOpen] = createSignal(false);
	const [getDuplicateOpen, setDuplicateOpen] = createSignal(false);
	const [getExportOpen, setExportOpen] = createSignal(false);
	const [getTranslateOpen, setTranslateOpen] = createSignal(false);
	const [getRestoreRevisionOpen, setRestoreRevisionOpen] = createSignal(false);
	const [getRestoreRevisionVersionId, setRestoreRevisionVersionId] =
		createSignal<number | null>(null);
	const [getPreviewOpen, setPreviewOpen] = createSignal(false);

	const [getDocumentRequestOpen, setDocumentRequestOpen] = createSignal(false);
	const [getProposeOpen, setProposeOpen] = createSignal(false);
	const [getPublishOpen, setPublishOpen] = createSignal(false);
	const [getPublishTarget, setPublishTarget] = createSignal<Exclude<
		DocumentVersionType,
		"revision"
	> | null>(null);
	const [getPublishAction, setPublishAction] = createSignal<
		"publish" | "compose" | null
	>(null);

	const isLoading = createMemo(() => {
		return props.collectionQuery.isLoading;
	});

	const isSuccess = createMemo(() => props.collectionQuery.data !== undefined);
	const isLoadingError = createMemo(() => props.collectionQuery.isLoadingError);

	const isSaving = createMemo(() => false);

	const isAutoSaving = createMemo(() => false);

	const isPublishing = createMemo(() => false);

	const brickTranslationErrors = createMemo(() => false);

	const errorLocales = createMemo((): string[] => []);

	const collectionNeedsMigrating = createMemo(() => {
		return props.collection()?.migrationStatus?.requiresMigration === true;
	});

	const autoSave = createMemo(() => {
		return props.collection()?.autoSave;
	});

	const isAutoSaveActive = createMemo(() => false);

	const saveDisabled = createMemo(() => true);

	const canPublishDocument = createMemo(() => false);

	const isBuilderLocked = createMemo(() => true);

	const isPublished = createMemo(() => false);

	const showRevisionNavigation = createMemo(() => true);

	const showUpsertButton = createMemo(() => false);

	const showPublishButton = createMemo(() => false);

	const showDeleteButton = createMemo(() => false);
	const showDuplicateButton = createMemo(() => false);
	const duplicateDisabled = createMemo(() => true);

	const createActions = createMemo((): Array<"create" | "request"> => []);
	const hasSavePermission = createMemo(() => false);

	const hasAutoSavePermission = createMemo(() => false);
	const latestAccess = createMemo((): LatestAccess => null);
	const isProposing = createMemo(() => false);

	const hasPublishPermission = createMemo(() => false);

	const hasDeletePermission = createMemo(() => false);
	const unpublishTarget = createMemo((): string | undefined => undefined);
	const hasUnpublishPermission = createMemo(() => false);
	const hasDuplicatePermission = createMemo(() => false);
	const showExportButton = createMemo(() => false);
	const showTranslateButton = createMemo(() => false);
	const hasTranslatePermission = createMemo(() => false);

	const showRestoreRevisionButton = createMemo(() => false);
	const showPreview = createMemo(() => false);

	const restorePermission = createMemo(() => undefined);

	const autoSaveUserEnabled = createMemo(() => false);

	// ------------------------------------------
	// Return
	return {
		getDeleteOpen,
		setDeleteOpen,
		getUnpublishOpen,
		setUnpublishOpen,
		getDuplicateOpen,
		setDuplicateOpen,
		getExportOpen,
		setExportOpen,
		getTranslateOpen,
		setTranslateOpen,
		getRestoreRevisionOpen,
		setRestoreRevisionOpen,
		getRestoreRevisionVersionId,
		setRestoreRevisionVersionId,
		getPreviewOpen,
		setPreviewOpen,
		getDocumentRequestOpen,
		setDocumentRequestOpen,
		getProposeOpen,
		setProposeOpen,
		getPublishOpen,
		setPublishOpen,
		getPublishTarget,
		setPublishTarget,
		getPublishAction,
		setPublishAction,
		isLoading,
		isSuccess,
		isLoadingError,
		isSaving,
		isAutoSaving,
		brickTranslationErrors,
		errorLocales,
		saveDisabled,
		canPublishDocument,
		isBuilderLocked,
		isContentLocked: isBuilderLocked,
		isDocumentLocked: isBuilderLocked,
		isPublished,
		showRevisionNavigation,
		showUpsertButton,
		createActions,
		hasSavePermission,
		latestAccess,
		isProposing,
		hasPublishPermission,
		showPublishButton,
		showDeleteButton,
		hasDeletePermission,
		unpublishTarget,
		hasUnpublishPermission,
		showDuplicateButton,
		duplicateDisabled,
		hasDuplicatePermission,
		showExportButton,
		showTranslateButton,
		hasTranslatePermission,
		collectionNeedsMigrating,
		autoSave,
		hasAutoSavePermission,
		isPublishing,
		isAutoSaveActive,
		showRestoreRevisionButton,
		showPreview,
		restorePermission,
		autoSaveUserEnabled,
	};
}

export type UseDocumentHistoryUIState = ReturnType<
	typeof useDocumentHistoryUIState
>;
