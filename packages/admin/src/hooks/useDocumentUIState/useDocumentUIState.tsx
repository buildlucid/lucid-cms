import type {
	Collection,
	DocumentVersionType,
	InternalCollectionDocument,
} from "@types";
import { type Accessor, createMemo, createSignal } from "solid-js";
import { findPreviewReplacement } from "@/components/DocumentPreview/utils/find-preview-replacement";
import { Permissions } from "@/constants/permissions";
import { useBrickStore } from "@/hooks/useBrickStore/useBrickStore";
import type api from "@/services/api";
import siteStore from "@/store/siteStore/siteStore";
import userPreferencesStore from "@/store/userPreferencesStore/userPreferencesStore";
import userStore from "@/store/userStore/userStore";
import brickHelpers from "@/utils/brick-helpers";
import { getDocumentCreateActions, getLatestAccess } from "@/utils/requests";
import { createDocumentLocalization } from "../useDocumentLocalization/useDocumentLocalization";
import useUserPreference from "../useUserPreference/useUserPreference";

export function useDocumentUiState(props: {
	collectionQuery: ReturnType<typeof api.collections.useGetSingle>;
	collection: Accessor<Collection | undefined>;
	collectionKey: Accessor<string>;
	documentQuery: ReturnType<typeof api.documents.useGetSingle>;
	document: Accessor<InternalCollectionDocument | undefined>;
	mode: "create" | "edit" | "history";
	version: Accessor<"latest" | string>;
	versionId: Accessor<number | undefined>;
	proposalEditable?: Accessor<boolean>;
	/** Another tab holds the document, so this one only views it. */
	heldElsewhere?: Accessor<boolean>;
	createDocumentMutation?: ReturnType<typeof api.documents.useCreateSingle>;
	requestDocumentMutation?: ReturnType<typeof api.documents.useRequestSingle>;
	proposeMutation?: ReturnType<typeof api.documents.useProposeSingle>;
	createSingleVersionMutation?: ReturnType<
		typeof api.documents.useCreateSingleVersion
	>;
	updateSingleVersionMutation?: ReturnType<
		typeof api.documents.useUpdateSingleVersion
	>;
	publishMutation?: ReturnType<typeof api.documents.usePublishSingle>;
	/** The saved version is still loading. */
	isLoadingSavedVersion?: Accessor<boolean>;
}) {
	const brickStore = useBrickStore();
	const { contentLocale } = createDocumentLocalization(props.collection);
	const [getDeleteOpen, setDeleteOpen] = createSignal(false);
	const [getUnpublishOpen, setUnpublishOpen] = createSignal(false);
	const [getDuplicateOpen, setDuplicateOpen] = createSignal(false);
	const [getExportOpen, setExportOpen] = createSignal(false);
	const [getTranslateOpen, setTranslateOpen] = createSignal(false);
	const [getRestoreRevisionOpen, setRestoreRevisionOpen] = createSignal(false);
	const [getRestoreRevisionVersionId, setRestoreRevisionVersionId] =
		createSignal<number | null>(null);
	const [autoSaveUserEnabled] = useUserPreference({
		value: userPreferencesStore.getAutoSaveEnabled,
		setValue: userPreferencesStore.setAutoSaveEnabled,
		defaultValue: true,
	});
	const [getPreferredPreviewOpen, setPreviewOpen] = useUserPreference({
		value: () =>
			props.collectionKey()
				? userPreferencesStore.getCollectionPreviewOpen(props.collectionKey())
				: undefined,
		setValue: (open) => {
			if (props.collectionKey()) {
				userPreferencesStore.setCollectionPreviewOpen(
					props.collectionKey(),
					open,
				);
			}
		},
		defaultValue: false,
	});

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
		return props.collectionQuery.isLoading || props.documentQuery.isLoading;
	});

	//* Keep the editor visible after a failed refresh.
	const isSuccess = createMemo(() => {
		if (props.mode === "create") {
			return props.collectionQuery.data !== undefined;
		}
		return (
			props.collectionQuery.data !== undefined &&
			props.documentQuery.data !== undefined
		);
	});

	const isLoadingError = createMemo(
		() =>
			props.collectionQuery.isLoadingError ||
			props.documentQuery.isLoadingError,
	);

	const isSaving = createMemo(() => {
		return (
			props.createSingleVersionMutation?.action.isPending ||
			props.createDocumentMutation?.action.isPending ||
			props.requestDocumentMutation?.action.isPending ||
			props.proposeMutation?.action.isPending ||
			props.isLoadingSavedVersion?.()
		);
	});

	const isAutoSaving = createMemo(() => {
		return props.updateSingleVersionMutation?.action.isPending || false;
	});

	const isPublishing = createMemo(() => {
		return props.publishMutation?.action.isPending || false;
	});

	const mutateErrors = createMemo(() => {
		return (
			props.updateSingleVersionMutation?.errors() ||
			props.createSingleVersionMutation?.errors() ||
			props.createDocumentMutation?.errors() ||
			props.requestDocumentMutation?.errors() ||
			props.proposeMutation?.errors()
		);
	});

	const errorLocales = createMemo(() => {
		return brickHelpers.getErrorLocales({
			fieldErrors: brickStore.get.fieldsErrors,
			brickErrors: brickStore.get.brickErrors,
		});
	});
	const brickTranslationErrors = createMemo(() => {
		const current = contentLocale() || "";
		return errorLocales().some((code) => code !== current);
	});

	const collectionNeedsMigrating = createMemo(() => {
		return props.collection()?.migrationStatus?.requiresMigration === true;
	});

	const autoSave = createMemo(() => {
		return props.collection()?.autoSave;
	});

	/** How this person changes latest: saving it, proposing changes in an update request, or not at all. */
	const latestAccess = createMemo(() => getLatestAccess(props.collection()));
	/** Changes to latest are proposed in an update request instead of saved, so latest isn't held, auto-saved or saved directly. */
	const isProposing = createMemo(
		() =>
			props.mode === "edit" &&
			props.version() === "latest" &&
			latestAccess() === "request",
	);

	/** Proposals follow their request's edit access, which also covers people requesting a document. */
	const hasUpdateAccess = createMemo(() => {
		if (props.version() === "proposal")
			return props.proposalEditable?.() === true;

		return latestAccess() !== null;
	});

	const isAutoSaveActive = createMemo(() => {
		if (props.version() === "proposal" && props.proposalEditable?.() !== true) {
			return false;
		}
		if (props.mode === "create") return false;
		if (props.mode === "history") return false;
		if (props.version() !== "latest" && props.version() !== "proposal") {
			return false;
		}
		if (props.document()?.isDeleted) return false;
		//* the person saves the agent's or AI translation's changes themselves, once they've reviewed them
		if (brickStore.get.reviewPending || props.heldElsewhere?.()) return false;
		if (isProposing()) return false;

		return hasUpdateAccess() && autoSave() && autoSaveUserEnabled();
	});

	//* with auto-save on too, Save only does something while there are unsaved changes, saving them straight away
	const saveDisabled = createMemo(
		() => !brickStore.getDocumentMutated() || isSaving() || isAutoSaving(),
	);

	const canPublishDocument = createMemo(() => {
		// Fallback, if the document has been mutated and not saved
		return !brickStore.getDocumentMutated() && !isSaving() && !mutateErrors();
	});

	/** Whether the document can't be edited in any tab, eg. it's locked or a read-only version. */
	const isDocumentLocked = createMemo(() => {
		if (props.mode === "history") return true;
		if (props.version() === "proposal" && props.proposalEditable?.() !== true) {
			return true;
		}

		if (props.collection()?.locked === true) {
			return true;
		}

		if (props.document()?.isDeleted === true) {
			return true;
		}

		if (props.version() !== "latest" && props.version() !== "proposal") {
			return true;
		}

		return false;
	});
	const isBuilderLocked = createMemo(
		() => isDocumentLocked() || props.heldElsewhere?.() === true,
	);

	const isPublished = createMemo(() => {
		return (
			props.document()?.versions?.published?.id !== null &&
			props.document()?.versions?.published?.id !== undefined
		);
	});

	const showRevisionNavigation = createMemo(() => {
		return Boolean(props.collection()?.revisions.enabled);
	});

	const showUpsertButton = createMemo(() => {
		if (isBuilderLocked()) return false;

		if (props.mode === "create") return true;
		if (props.version() === "latest" || props.version() === "proposal") {
			return true;
		}

		return false;
	});

	const showPublishButton = createMemo(() => {
		if (props.mode === "create" || isBuilderLocked()) return false;
		if (props.version() !== "latest" && props.version() !== "proposal") {
			return false;
		}
		return true;
	});

	const showDeleteButton = createMemo(() => {
		if (props.version() === "proposal" || props.version() === "snapshot") {
			return false;
		}
		if (props.document()?.isDeleted) return false;
		return props.mode === "edit" && props.collection()?.mode === "multiple";
	});

	/** The environment being viewed, when the document is published to it. */
	const unpublishTarget = createMemo(() => {
		const version = props.version();
		if (props.mode !== "edit" || props.document()?.isDeleted) return undefined;
		if (props.collection()?.locked) return undefined;

		const isEnvironment = props
			.collection()
			?.publishing.environments.some(
				(environment) => environment.key === version,
			);
		return isEnvironment && props.document()?.versions[version]
			? version
			: undefined;
	});

	/** Unpublishing directly needs publish access, while requesting it needs publish or publish request access. */
	const hasUnpublishPermission = createMemo(() => {
		const permissions = props.collection()?.permissions;
		if (!permissions) return false;

		return userStore.get.hasPermission([
			permissions.publish,
			permissions.publishRequest,
		]).some;
	});

	const showDuplicateButton = createMemo(() => {
		if (props.mode !== "edit") return false;
		if (props.version() !== "latest") return false;
		if (props.document()?.isDeleted) return false;
		if (props.collection()?.locked) return false;
		return props.collection()?.mode === "multiple";
	});

	/** Exports read saved latest content, so they're offered from latest only. */
	const showExportButton = createMemo(() => {
		if (props.mode !== "edit") return false;
		if (props.version() !== "latest") return false;
		if (props.document()?.isDeleted) return false;
		return props.collection()?.transfer.export === true;
	});

	/** Translations start from latest, so they're offered there in localized collections with AI translation on. */
	const showTranslateButton = createMemo(() => {
		if (props.mode !== "edit") return false;
		if (props.version() !== "latest") return false;
		if (props.document()?.isDeleted) return false;
		const localization = props.collection()?.localized;
		return (
			localization !== undefined &&
			localization !== false &&
			localization.locales.length > 1 &&
			siteStore.get.isAiFeatureEnabled("contentTranslation")
		);
	});
	//* translating changes content, whether into requests or the editor
	const hasTranslatePermission = createMemo(
		() =>
			hasUpdateAccess() &&
			userStore.get.hasPermission([Permissions.AiTranslate]).all,
	);

	/**
	 * Prevents duplication until the latest local changes have been persisted
	 */
	const duplicateDisabled = createMemo(
		() => brickStore.getDocumentMutated() || isSaving() || isAutoSaving(),
	);

	/** How the create screen can add the document, default first: create it or request it. */
	const createActions = createMemo(() =>
		getDocumentCreateActions(props.collection()),
	);

	const hasSavePermission = createMemo(() => {
		if (props.mode === "create") return createActions().length > 0;
		return hasUpdateAccess();
	});

	/** Save is pending and will navigate away. */
	const isSavingAway = createMemo(
		() =>
			props.createDocumentMutation?.action.isPending ||
			props.requestDocumentMutation?.action.isPending ||
			props.proposeMutation?.action.isPending ||
			false,
	);

	/**
	 * Locks fields when the builder is locked, save permission is missing or a save will navigate
	 * away. Header actions use `isBuilderLocked`.
	 */
	const isContentLocked = createMemo(
		() => isBuilderLocked() || !hasSavePermission() || isSavingAway(),
	);

	const hasAutoSavePermission = createMemo(() => {
		if (props.version() === "proposal" && props.proposalEditable?.() !== true) {
			return false;
		}
		if (props.mode === "create") return false;
		if (props.mode === "history") return false;
		if (props.version() !== "latest" && props.version() !== "proposal") {
			return false;
		}
		if (props.document()?.isDeleted) return false;
		if (isProposing()) return false;

		return hasUpdateAccess() && props.collection()?.autoSave;
	});

	const hasPublishPermission = createMemo(() => {
		const target = getPublishTarget();

		const environmentPermission = props
			.collection()
			?.publishing.environments.find(
				(environment) => environment.key === target,
			)?.permissions.publish;

		const permission =
			target !== null
				? environmentPermission
				: props.collection()?.permissions.publish;
		if (!permission) return false;

		return userStore.get.hasPermission([permission]).all;
	});

	/** Deleting directly or requesting deletion, the modal offers whichever is allowed. */
	const hasDeletePermission = createMemo(() => {
		const permissions = props.collection()?.permissions;
		if (!permissions) return false;

		return userStore.get.hasPermission([
			permissions.delete,
			permissions.deleteRequest,
		]).some;
	});

	/** Duplicating reads the source and creates a new document, or requests one where creating isn't allowed. */
	const hasDuplicatePermission = createMemo(() => {
		const permissions = props.collection()?.permissions;
		if (!permissions) return false;

		return (
			userStore.get.hasPermission([permissions.read]).all &&
			createActions().length > 0
		);
	});

	const showRestoreRevisionButton = createMemo(() => {
		if (props.mode === "create") return false;
		if (props.mode === "history") return false;
		if (props.version() !== "revision") return false;
		if (props.document()?.isDeleted) return false;
		if (props.collection()?.revisions.enabled === false) return false;
		if (props.versionId() === undefined) return false;
		//* restoring saves latest or proposes it, so it's for people who can do either
		return latestAccess() !== null;
	});

	const showPreview = createMemo(() => {
		const version = props.version();
		const requiresVersionId =
			version === "revision" ||
			version === "snapshot" ||
			version === "proposal";

		return (
			props.mode === "edit" &&
			props.document()?.id !== undefined &&
			(!requiresVersionId || props.versionId() !== undefined) &&
			props.document()?.isDeleted !== true &&
			//* a slot can replace the preview with something that needs no page of the site
			(props.collection()?.capabilities.preview === true ||
				findPreviewReplacement(props.collectionKey()) !== undefined)
		);
	});
	const getPreviewOpen = createMemo(
		() => showPreview() && getPreferredPreviewOpen(),
	);

	const restorePermission = createMemo(
		() => props.collection()?.permissions.restoreRevisions,
	);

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
		isContentLocked,
		isDocumentLocked,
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
export type UseDocumentUiState = ReturnType<typeof useDocumentUiState>;
