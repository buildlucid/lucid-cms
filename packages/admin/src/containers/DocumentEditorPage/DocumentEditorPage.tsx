import { useNavigate, useParams } from "@solidjs/router";
import type { RequestDetails, RequestDocument } from "@types";
import classnames from "classnames";
import { TbOutlineAlertTriangle } from "solid-icons/tb";
import {
	type Accessor,
	type Component,
	createEffect,
	createMemo,
	createSignal,
	flush,
	Match,
	onCleanup,
	Show,
	Switch,
	untrack,
} from "solid-js";
import Alert from "@/components/Alert/Alert";
import AlignDocumentModal, {
	type AlignmentSource,
} from "@/components/AlignDocumentModal/AlignDocumentModal";
import { BuilderBricks } from "@/components/BuilderBricks/BuilderBricks";
import Button from "@/components/Button/Button";
import { CollectionPseudoBrick } from "@/components/CollectionPseudoBrick/CollectionPseudoBrick";
import DocumentComparisonBar from "@/components/DocumentComparison/DocumentComparisonBar";
import ReadOnlyDocument from "@/components/DocumentComparison/ReadOnlyDocument";
import { DocumentPreview } from "@/components/DocumentPreview/DocumentPreview";
import { findPreviewReplacement } from "@/components/DocumentPreview/utils/find-preview-replacement";
import { DocumentSidebar } from "@/components/DocumentSidebar/DocumentSidebar";
import ErrorState from "@/components/ErrorState/ErrorState";
import { FixedBricks } from "@/components/FixedBricks/FixedBricks";
import {
	type BuilderView,
	PageBuilderHeader,
} from "@/components/PageBuilderHeader/PageBuilderHeader";
import type { ViewSelectorOption } from "@/components/PageBuilderHeader/parts/ViewSelector";
import { PageLayoutCorners } from "@/components/PageLayout/parts/PageLayoutCorners";
import Skeleton from "@/components/Skeleton/Skeleton";
import WorkflowStageSelect from "@/components/WorkflowStageSelect/WorkflowStageSelect";
import { useAgentSession } from "@/hooks/useAgentSession/useAgentSession";
import { useBuilderEdits } from "@/hooks/useBuilderEdits/useBuilderEdits";
import { useBuilderPreview } from "@/hooks/useBuilderPreview/useBuilderPreview";
import { useBuilderSideBySide } from "@/hooks/useBuilderSideBySide/useBuilderSideBySide";
import { useBuilderSplit } from "@/hooks/useBuilderSplit/useBuilderSplit";
import { useBuilderTools } from "@/hooks/useBuilderTools/useBuilderTools";
import { useDocumentAutoSave } from "@/hooks/useDocumentAutoSave/useDocumentAutoSave";
import {
	type ComparisonOption,
	useDocumentComparison,
} from "@/hooks/useDocumentComparison/useDocumentComparison";
import { useDocumentEditors } from "@/hooks/useDocumentEditors/useDocumentEditors";
import { useDocumentMutations } from "@/hooks/useDocumentMutations/useDocumentMutations";
import { useDocumentState } from "@/hooks/useDocumentState/useDocumentState";
import { useDocumentUiState } from "@/hooks/useDocumentUiState/useDocumentUiState";
import { useNavigationGuard } from "@/hooks/useNavigationGuard/useNavigationGuard";
import { PageBuilderStateProvider } from "@/hooks/usePageBuilderState/usePageBuilderState";
import { usePageTitle } from "@/hooks/usePageTitle/usePageTitle";
import { useStoredVersionRedirect } from "@/hooks/useStoredVersionRedirect/useStoredVersionRedirect";
import api from "@/services/api";
import brickStore from "@/store/brickStore/brickStore";
import navigationStore from "@/store/navigationStore/navigationStore";
import pageBuilderModalsStore from "@/store/pageBuilderModalsStore/pageBuilderModalsStore";
import userPreferencesStore from "@/store/userPreferencesStore/userPreferencesStore";
import userStore from "@/store/userStore/userStore";
import T from "@/translations";
import { formatRelationFilterValue } from "@/utils/document-filter-fields";
import { getDocumentPreviewLabel } from "@/utils/document-table-helpers";
import helpers from "@/utils/helpers";
import {
	changesContent,
	isLatestCopy,
	isLockedForCreator,
} from "@/utils/requests";
import { getRequestRoute } from "@/utils/route-helpers";
import BuilderSplitHandle from "./parts/BuilderSplitHandle";
import DetailsColumn from "./parts/DetailsColumn";
import DocumentChangedNotice from "./parts/DocumentChangedNotice";
import DocumentEditorSkeleton, {
	type DocumentEditorSkeletonLayout,
} from "./parts/DocumentEditorSkeleton";
import DocumentHeldModal from "./parts/DocumentHeldModal";
import DocumentNotice from "./parts/DocumentNotice";
import DocumentProposingNotice from "./parts/DocumentProposingNotice";
import { PageBuilderModals } from "./parts/PageBuilderModals";

const DocumentEditorPage: Component<{
	mode: "create" | "edit";
	version?: "latest" | "revision" | "snapshot" | "proposal";
	versionId?: Accessor<number | undefined>;
	/** Set when editing a request proposal, which keeps the editor inside its request. */
	request?: Accessor<RequestDetails | undefined>;
	requestDocument?: Accessor<RequestDocument | undefined>;
}> = (props) => {
	// ----------------------------------
	// Hooks & State
	const params = useParams();
	const navigate = useNavigate();
	const [getStateLoading, setStateLoading] = createSignal(true);
	const versionType = createMemo(
		() => props.version || params.versionType || "latest",
	);
	const routeVersionId = createMemo(() =>
		params.versionId ? Number.parseInt(params.versionId, 10) : undefined,
	);
	const versionId = createMemo(() => props.versionId?.() ?? routeVersionId());
	//* the person can change this document within its open request
	const requestEditable = createMemo(
		() =>
			props.request?.()?.status === "open" &&
			props.requestDocument?.()?.permissions.edit === true,
	);
	let snapshotTimeout: ReturnType<typeof setTimeout> | undefined;
	//* the document and version the builder's content was loaded for, which the router can move on from before it reloads
	const [hydratedViewKey, setHydratedViewKey] = createSignal<string | null>(
		null,
	);
	//* set from the editors below, which need the UI state to know whether this tab can hold the document
	const [heldElsewhere, setHeldElsewhere] = createSignal(false);
	const [previewToolbar, setPreviewToolbar] = createSignal<HTMLDivElement>();
	const agentSession = useAgentSession();
	const sideBySide = useBuilderSideBySide();
	const split = useBuilderSplit();

	const docState = useDocumentState({
		mode: props.mode,
		version: versionType,
		versionId: versionId,
	});
	const redirecting = useStoredVersionRedirect({
		enabled: () => props.mode === "edit" && props.request === undefined,
		collectionKey: docState.collectionKey,
		documentId: docState.documentId,
		versionType,
		versionId,
	});

	const mutations = useDocumentMutations({
		collection: docState.collection,
		collectionKey: docState.collectionKey,
		documentId: docState.documentId,
		collectionSingularName: docState.collectionSingularName,
		version: versionType,
		mode: props.mode,
		document: docState.document,
		versionId: versionId,
		//* the server refused a save as another tab took over, which the next heartbeat would only show later
		onHeld: () => editors.refresh(),
	});

	//* which document and version the route shows, to tell when the builder's content belongs to another
	const getViewKey = (): string | null => {
		if (props.mode === "create") {
			return `create:${docState.collectionKey()}`;
		}

		const routeDocumentId = docState.documentId();
		if (routeDocumentId === undefined) return null;

		const routeVersionKey =
			versionType() === "revision"
				? `revision:${versionId() ?? "unknown"}`
				: versionType() === "snapshot" || versionType() === "proposal"
					? `${versionType()}:${versionId() ?? "unknown"}`
					: `status:${versionType()}`;

		return `${docState.collectionKey()}:${routeDocumentId}:${routeVersionKey}`;
	};

	const uiState = useDocumentUiState({
		collectionQuery: docState.collectionQuery,
		collection: docState.collection,
		collectionKey: docState.collectionKey,
		document: docState.document,
		documentQuery: docState.documentQuery,
		mode: props.mode,
		version: versionType,
		versionId: versionId,
		createDocumentMutation: mutations.createDocumentMutation,
		requestDocumentMutation: mutations.requestDocumentMutation,
		proposeMutation: mutations.proposeMutation,
		createSingleVersionMutation: mutations.createSingleVersionMutation,
		updateSingleVersionMutation: mutations.updateSingleVersionMutation,
		publishMutation: mutations.publishMutation,
		isLoadingSavedVersion: mutations.isLoadingSavedVersion,
		//* only create and update requests change content, so a publish request's copy of latest is read only
		proposalEditable: () => {
			const request = props.request?.();
			return (
				request !== undefined &&
				changesContent(request.type) &&
				requestEditable()
			);
		},
		heldElsewhere,
	});
	//* one tab at a time edits a document, so the agent's other tools can't replace unsaved changes either
	const editors = useDocumentEditors({
		collectionKey: docState.collectionKey,
		documentId: docState.documentId,
		requestId: () => props.request?.()?.id ?? null,
		//* people proposing changes never save latest, so they leave it free for those who do
		enabled: () =>
			props.mode === "edit" &&
			docState.document() !== undefined &&
			!uiState.isDocumentLocked() &&
			uiState.hasSavePermission() &&
			!uiState.isProposing(),
	});
	createEffect(
		() => !editors.holding(),
		(held) => {
			setHeldElsewhere(held);
		},
	);
	const documentLabel = createMemo(() => {
		const document = docState.document();
		if (props.mode === "create" || !document) {
			return T()("actions.create.document", {
				collectionSingle: docState.collectionSingularName(),
			});
		}
		return getDocumentPreviewLabel({
			collection: docState.collection(),
			document,
			contentLocale: docState.contentLocale() ?? "",
		});
	});
	//* the agent works on what this editor shows, unsaved changes included, once the content for this document and version has loaded
	useBuilderTools({
		enabled: () =>
			uiState.isSuccess() &&
			getViewKey() !== null &&
			hydratedViewKey() === getViewKey() &&
			(props.mode === "create" ||
				(docState.document() !== undefined &&
					(versionType() === "latest" || versionType() === "proposal"))),
		collection: docState.collection,
		collectionKey: docState.collectionKey,
		documentId: docState.documentId,
		versionId: () => docState.document()?.versionId ?? undefined,
		requestId: () => props.request?.()?.id ?? null,
		label: documentLabel,
		locales: docState.contentLocales,
		editable: () => !uiState.isContentLocked(),
	});
	const edits = useBuilderEdits({
		enabled: () => !uiState.isContentLocked(),
		collection: docState.collection,
		collectionKey: docState.collectionKey,
		documentId: docState.documentId,
		locales: docState.contentLocales,
	});

	const autoSave = useDocumentAutoSave({
		updateSingleVersionMutation: mutations.updateSingleVersionMutation,
		checkSingleVersionMutation: mutations.checkSingleVersionMutation,
		document: docState.document,
		collection: docState.collection,
		hasDraftSyncPermission: () =>
			uiState.hasSavePermission() && !uiState.isBuilderLocked(),
		autoSaveActive: uiState.isAutoSaveActive,
		isSaving: uiState.isSaving,
	});
	//* request snapshots can't change, so only latest and proposals open side by side
	const comparisonAvailable = () =>
		props.mode === "edit" &&
		(versionType() === "latest" || versionType() === "proposal");
	//* the side-by-side key of the editable document on the left
	const comparisonKey = createMemo(() => {
		if (versionType() === "latest") return "latest";
		const request = props.request?.();
		return request && versionType() === "proposal"
			? `proposal:${request.id}`
			: undefined;
	});
	const comparison = useDocumentComparison({
		state: docState,
		available: comparisonAvailable,
		currentKey: comparisonKey,
		preferSource: () => !!props.request?.()?.locales,
	});
	const destinationContentId = () => {
		const document = docState.document();
		const metadata = mutations.autoSaveMetadata();
		if (document && metadata?.versionId === document.versionId) {
			return metadata.contentId;
		}
		if (versionType() === "proposal") {
			return props.requestDocument?.()?.contentId ?? undefined;
		}
		return document?.versions[versionType()]?.contentId;
	};
	const preview = useBuilderPreview({
		collection: docState.collection,
		collectionKey: docState.collectionKey,
		documentId: docState.documentId,
		document: docState.document,
		versionType,
		versionId,
		autoSaveMetadata: mutations.autoSaveMetadata,
		locale: docState.contentLocale,
		locales: docState.contentLocales,
		label: documentLabel,
		dirty: docState.isDocumentMutated,
		//* the preview shows unsaved edits only to those who could save them
		canSave: () => uiState.hasSavePermission() && !uiState.isBuilderLocked(),
		editableLocales: () =>
			versionType() === "proposal"
				? (props.request?.()?.locales ?? null)
				: null,
		ready: () => getViewKey() !== null && hydratedViewKey() === getViewKey(),
		collections: docState.collections,
	});

	const navigationGuard = useNavigationGuard(docState.shouldBlockNavigation);
	// ------------------------------------------
	// Setup document state
	const setDocumentState = () => {
		if (brickStore.get.relationFieldDragCount > 0) return;

		const collection = docState.collection();
		if (!collection) return;

		const document = docState.document();
		if (props.mode === "edit") {
			const routeDocumentId = docState.documentId();
			if (!document || routeDocumentId === undefined) return;
			if (document.id !== routeDocumentId) return;
		}

		const nextViewKey = getViewKey();
		const shouldMerge =
			nextViewKey !== null && hydratedViewKey() === nextViewKey;
		const hasUnsavedChanges =
			brickStore.get.initialSnapshot !== null &&
			brickStore.getDocumentMutated();
		let didHydrateStore = false;

		if (!shouldMerge) {
			setStateLoading(true);
		}

		if (!shouldMerge) {
			brickStore.get.reset();
		}

		brickStore.set((s) => {
			s.collectionLocalized = collection.localized !== false;
		});

		//* preserve local unsaved edits during same-view background query updates
		//* A relation refetch can return stale content that would overwrite local edits.
		//* Prompt before replacing local edits with newer saved content.
		if (shouldMerge && hasUnsavedChanges) {
			const saved = document?.contentId ?? null;
			brickStore.set((s) => {
				s.locked = uiState.isContentLocked();
				if (s.baseContentId === null) {
					s.baseContentId = saved;
				} else if (saved !== null && saved !== s.baseContentId) {
					s.contentChanged = true;
				}
			});
		} else {
			if (shouldMerge) {
				//* steps survive this tab's own saves, but not content saved elsewhere, which they weren't made against
				const base = brickStore.get.baseContentId;
				if (base !== null && base !== (document?.contentId ?? null)) {
					brickStore.edits.clear();
				}
				brickStore.get.syncBricks(document, collection);
			} else {
				brickStore.get.setBricks(document, collection);
			}
			brickStore.get.setRefs(docState.refs());
			brickStore.set((s) => {
				s.locked = uiState.isContentLocked();
				s.baseContentId = document?.contentId ?? null;
				s.contentChanged = false;
			});
			didHydrateStore = true;
		}

		if (snapshotTimeout !== undefined) clearTimeout(snapshotTimeout);
		snapshotTimeout = undefined;

		// Only advance the dirty-state baseline after the store was actually
		// rehydrated from server data. Same-view refetches that are skipped to
		// protect unsaved edits must not mark the current local state as saved.
		if (didHydrateStore) {
			snapshotTimeout = setTimeout(() => {
				brickStore.get.captureInitialSnapshot();
			}, 0);
		}

		setHydratedViewKey(nextViewKey);

		if (!shouldMerge) {
			setStateLoading(false);
			return;
		}
	};

	// ---------------------------------
	// Queries
	//* the person's own open update request for this document, which their changes belong in
	const ownUpdateRequest = api.requests.useGetMultiple({
		queryParams: {
			filters: {
				status: () => "open",
				type: () => "update",
				createdBy: () => userStore.get.user?.id,
				document: () => {
					const id = docState.documentId();
					return id === undefined
						? undefined
						: formatRelationFilterValue({
								collectionKey: docState.collectionKey(),
								id,
							});
				},
			},
			perPage: 1,
		},
		enabled: () => uiState.isProposing(),
	});

	// ---------------------------------
	// Memos
	const [alignOpen, setAlignOpen] = createSignal(false);
	const loading = createMemo(
		() =>
			redirecting() ||
			uiState.isLoading() ||
			getStateLoading() ||
			docState.collectionsQuery.isLoading,
	);
	/** Access errors redirect. Other initial load failures show a retry. */
	const loadFailed = createMemo(
		() =>
			uiState.isLoadingError() &&
			!docState.collectionAccessError() &&
			!docState.documentAccessError(),
	);
	/** A publish request's copy of latest, which can't be edited but can be refreshed from latest. */
	const isPublishCopy = createMemo(() => {
		const request = props.request?.();
		return (
			versionType() === "proposal" &&
			request !== undefined &&
			isLatestCopy(request.type, props.requestDocument?.())
		);
	});
	/**
	 * Latest's stage needs update, and a proposal's needs edit access to its request, which a
	 * publish request's read-only copy of latest has too so it can move on to a stage that publishes.
	 */
	const canUpdateWorkflow = createMemo(() => {
		if (
			docState.collection()?.locked === true ||
			docState.document()?.isDeleted === true
		) {
			return false;
		}
		if (isPublishCopy()) return requestEditable();
		if (uiState.isBuilderLocked()) return false;
		if (versionType() === "proposal") return true;

		const permission = docState.collection()?.permissions.update;
		return (
			permission !== undefined && userStore.get.hasPermission([permission]).all
		);
	});
	const disableWorkflow = createMemo(() => !canUpdateWorkflow());
	const requestLink = createMemo(() => {
		const request = props.request?.();
		return request ? getRequestRoute({ requestId: request.id }) : undefined;
	});
	const currentViewLabel = createMemo(() => {
		const request = props.request?.();
		if (!request) return undefined;
		return T()(
			isPublishCopy()
				? "requests.copy.selector"
				: versionType() === "proposal"
					? "requests.proposal.selector"
					: "requests.snapshot.selector",
			{ request: request.title },
		);
	});
	//* latest aligns with environments, proposals also with latest, and publish copies only refresh from latest
	const alignmentSources = createMemo<AlignmentSource[]>(() => {
		const document = docState.document();
		if (!document) return [];

		const sources: AlignmentSource[] = [];
		if (versionType() === "proposal" && document.versions.latest) {
			sources.push({
				key: "latest",
				label: T()("common.status.latest"),
				contentId: document.versions.latest.contentId,
			});
		}
		if (isPublishCopy()) return sources;
		for (const environment of docState.collection()?.publishing.environments ??
			[]) {
			const version = document.versions[environment.key];
			if (version) {
				sources.push({
					key: environment.key,
					label: helpers.getLocaleValue({
						value: environment.label,
						fallback: environment.key,
					}),
					contentId: version.contentId,
				});
			}
		}
		return sources;
	});
	//* people proposing changes align latest through a new update request
	const canAlign = createMemo(() => {
		if (alignmentSources().length === 0) return false;
		if (isPublishCopy()) return requestEditable();
		if (versionType() === "latest") {
			return !uiState.isBuilderLocked() && uiState.latestAccess() !== null;
		}
		return versionType() === "proposal" && !uiState.isBuilderLocked();
	});
	//* creators who lost the permission to change their request are told why it's locked
	const lockedForCreator = createMemo(() => {
		const request = props.request?.();
		return request !== undefined && isLockedForCreator(request);
	});
	const ownRequest = createMemo(() => {
		const request = ownUpdateRequest.data?.data[0];
		const documentId = docState.documentId();
		if (!request || documentId === undefined) return undefined;
		return {
			title: request.title,
			href: getRequestRoute({
				requestId: request.id,
				content: { collectionKey: docState.collectionKey(), documentId },
			}),
		};
	});
	const relationVersionType = createMemo(() => {
		if (versionType() === "revision" || versionType() === "proposal") {
			return "latest";
		}
		return versionType();
	});
	const collectionFields = createMemo(
		() => docState.collection()?.fields ?? [],
	);
	const fixedBrickConfig = createMemo(
		() => docState.collection()?.fixedBricks ?? [],
	);
	const builderBrickConfig = createMemo(
		() => docState.collection()?.builderBricks ?? [],
	);
	//* the preview and a comparison share the space beside the fields, so the preview waits while comparing
	const previewing = createMemo(
		() => sideBySide() && uiState.getPreviewOpen() && !comparison.open(),
	);
	//* request snapshots show no details, proposals do
	const detailsAvailable = createMemo(
		() => !props.request || versionType() === "proposal",
	);
	//* what the builder will show beside its fields, read from the route and preferences as the document is still loading
	const skeletonLayout = createMemo<DocumentEditorSkeletonLayout>(() => {
		if (!sideBySide()) return "fields";
		if (comparison.selectedKey() !== undefined) return "compare";
		if (
			props.mode === "edit" &&
			(docState.collection()?.capabilities.preview !== false ||
				findPreviewReplacement(docState.collectionKey()) !== undefined) &&
			userPreferencesStore.getCollectionPreviewOpen(docState.collectionKey())
		) {
			return "preview";
		}
		return "fields";
	});
	//* the details show while editing: beside the fields where they fit, otherwise below them
	const detailsBeside = createMemo(
		() =>
			detailsAvailable() && sideBySide() && !previewing() && !comparison.open(),
	);
	const detailsBelow = createMemo(() => detailsAvailable() && !sideBySide());
	//* notices take their own room at the end of the fields, so they never cover the last of them
	const showNotices = createMemo(
		() =>
			(!editors.noticeOpen() && editors.holder() !== null) ||
			uiState.collectionNeedsMigrating(),
	);
	const showComparisonToggle = createMemo(
		() =>
			comparison.available() &&
			comparison
				.options()
				.some(
					(option) =>
						option.versionId !== null && option.key !== comparisonKey(),
				),
	);
	const view = createMemo((): BuilderView => {
		if (comparison.open()) return "compare";
		return previewing() ? "preview" : "fields";
	});
	const viewOptions = createMemo(() => {
		const options: Exclude<BuilderView, "fields">[] = [];
		if (uiState.showPreview() && sideBySide()) options.push("preview");
		//* offered wherever this version can open side by side, so the switch stays put as the language changes
		if (comparison.available()) options.push("compare");
		return options;
	});
	const disabledViews = createMemo((): Exclude<BuilderView, "fields">[] =>
		showComparisonToggle() ? [] : ["compare"],
	);

	// ---------------------------------
	// Effects
	usePageTitle(() => {
		if (props.mode === "create") return documentLabel();
		const context = props.request?.()?.title ?? docState.collectionName();
		if (!docState.document()) return context;

		return context ? `${documentLabel()} · ${context}` : documentLabel();
	});

	createEffect(
		() => [
			docState.collection(),
			docState.document(),
			docState.refs(),
			docState.documentId(),
			versionType(),
			versionId(),
			brickStore.get.relationFieldDragCount,
		],
		() => {
			untrack(setDocumentState);
		},
	);

	//* another tab taking hold, or letting go, locks or unlocks the fields straight away
	createEffect(uiState.isContentLocked, (locked) => {
		brickStore.set((s) => {
			s.locked = locked;
		});
	});
	//* once the person saves or drops the agent's or AI translation's changes, autosave carries on
	createEffect(
		() => brickStore.get.reviewPending && !brickStore.getDocumentMutated(),
		(reviewed) => {
			if (reviewed) {
				brickStore.set((s) => {
					s.reviewPending = false;
				});
			}
		},
	);

	//* Keep the preview width while loading another version to avoid flashing navigation.
	createEffect(
		() => (loading() ? undefined : previewing()),
		(tucked) => {
			if (tucked === undefined) return;
			navigationStore.set((s) => {
				s.tucked = tucked;
			});
		},
	);
	//* Collapse the details when the chat opens.
	createEffect(
		agentSession.panel.visible,
		(visible) => {
			if (visible && untrack(detailsBeside)) {
				userPreferencesStore.setSectionOpen("pageBuilder.sidebar", false);
			}
		},
		{ defer: true },
	);
	//* Keep the edited item open and remove the preview controls when the preview closes.
	createEffect(
		previewing,
		(open) => {
			if (open) return;
			preview.focus.forgetOpened();
			setPreviewToolbar(undefined);
		},
		{ defer: true },
	);

	onCleanup(() => {
		navigationStore.set((s) => {
			s.tucked = false;
		});
		if (snapshotTimeout !== undefined) clearTimeout(snapshotTimeout);
		setHydratedViewKey(null);
		preview.scroll.reset();
		brickStore.get.reset();
		pageBuilderModalsStore.reset();
	});

	createEffect(
		() => {
			if (docState.collectionAccessError()) return "/admin";
			if (!docState.documentAccessError()) return undefined;
			return docState.collection()?.mode === "multiple"
				? `/admin/collections/${docState.collectionKey()}`
				: "/admin";
		},
		(redirect) => {
			if (redirect) navigate(redirect, { replace: true });
		},
	);

	// ----------------------------------
	// Functions
	//* comparing hides the preview without changing whether it's open, so the fields alone close both
	const changeView = (next: BuilderView) => {
		if (next === "compare") {
			if (!comparison.open()) comparison.toggle();
			return;
		}
		if (comparison.open()) comparison.close();
		uiState.setPreviewOpen(next === "preview");
	};
	//* side-by-side stays open when moving between editable versions, and
	//* read-only versions open in its right column instead. The view picked is
	//* remembered so closing the comparison returns to it.
	const resolveVersionChange = async (option: ViewSelectorOption) => {
		const compared = comparison.selectedKey();
		if (compared && option.type === "environment" && option.compareKey) {
			comparison.rememberView(option.location);
			comparison.select(option.compareKey);
			return null;
		}

		await preview.scroll.keep();
		if (!compared) return option.location;

		comparison.rememberView(undefined);
		//* comparing against the version being opened swaps the columns
		const keep = option.compareKey === compared ? comparisonKey() : compared;
		if (!keep) return option.location;

		return `${option.location}?compare=${encodeURIComponent(keep)}`;
	};
	/** Leaves a document another tab holds, for the request or list it was opened from. */
	const leave = () => {
		const link = requestLink();
		if (link) {
			navigate(link);
			return;
		}
		navigate(
			docState.collection()?.mode === "multiple"
				? `/admin/collections/${docState.collectionKey()}`
				: "/admin",
		);
	};
	const retryLoad = () => {
		for (const query of [docState.collectionQuery, docState.documentQuery]) {
			if (query.isError) void query.refetch();
		}
	};
	/** Drops unsaved edits for the saved content that changed under them. */
	const reloadChangedContent = async () => {
		autoSave.debouncedAutoSave.clear();
		await docState.documentQuery.refetch();
		//* the edits are dropped, so they stop counting as unsaved and the merge replaces them
		brickStore.get.captureInitialSnapshot();
		//* the merge reads the new baseline straight away
		flush();
		setDocumentState();
	};
	/** Keeps unsaved edits, so the next save replaces the content that changed under them. */
	const keepEdits = async () => {
		await docState.documentQuery.refetch();
		brickStore.set((s) => {
			s.baseContentId = docState.document()?.contentId ?? null;
			s.contentChanged = false;
		});
		autoSave.debouncedAutoSave();
	};
	const selectLeftVersion = (option: ComparisonOption) => {
		const compared = comparison.selectedKey();
		if (!option.location || !compared) return;

		comparison.rememberView(undefined);
		//* opening the right column's version on the left swaps the columns
		const keep = option.key === compared ? comparisonKey() : compared;
		navigate(
			keep
				? `${option.location}?compare=${encodeURIComponent(keep)}`
				: option.location,
		);
	};

	// ----------------------------------
	// Render
	return (
		<Switch>
			<Match when={loadFailed()}>
				<ErrorState
					class="min-h-screen"
					icon={<TbOutlineAlertTriangle />}
					actions={
						<Button
							variant="primary"
							size="sm"
							loading={
								docState.collectionQuery.isFetching ||
								docState.documentQuery.isFetching
							}
							onClick={retryLoad}
						>
							{T()("common.try.again")}
						</Button>
					}
				/>
			</Match>
			<Match when={loading()}>
				<DocumentEditorSkeleton
					layout={skeletonLayout()}
					fieldsWidth={split.size()}
					details={
						detailsAvailable() && sideBySide()
							? userPreferencesStore.getSectionOpen("pageBuilder.sidebar") ===
								false
								? "collapsed"
								: "open"
							: undefined
					}
				/>
			</Match>
			<Match when={uiState.isSuccess()}>
				<PageBuilderStateProvider
					mode={props.mode}
					version={versionType}
					versionId={versionId}
					relationVersionType={relationVersionType}
					request={props.request}
					disableWorkflow={disableWorkflow}
					documentState={docState}
					mutations={mutations}
					uiState={uiState}
					autoSave={autoSave}
					navigationGuard={navigationGuard}
				>
					<div class="flex flex-col">
						<PageBuilderHeader
							mode={props.mode}
							version={versionType}
							versionId={versionId}
							currentViewLabel={currentViewLabel}
							view={
								viewOptions().length > 0
									? {
											value: view,
											options: viewOptions,
											disabled: disabledViews,
											onChange: changeView,
										}
									: undefined
							}
							previewBar={
								previewing()
									? { fieldsWidth: split.size, setToolbar: setPreviewToolbar }
									: undefined
							}
							requestLink={requestLink()}
							onPreviewLinksRevoked={preview.restart}
							edits={uiState.isBuilderLocked() ? undefined : edits}
							state={{
								collection: docState.collection,
								collectionKey: docState.collectionKey,
								collectionName: docState.collectionName,
								collectionSingularName: docState.collectionSingularName,
								documentId: docState.documentId,
								document: docState.document,
								autoSaveMetadata: mutations.autoSaveMetadata,
								ui: uiState,
								autoSave: autoSave,
								autoSaveUserEnabled: uiState.autoSaveUserEnabled,
								showRevisionNavigation: uiState.showRevisionNavigation,
								isDocumentMutated: docState.isDocumentMutated,
							}}
							actions={{
								upsertDocumentAction: mutations.upsertDocumentAction,
								publishDocumentAction: mutations.publishDocumentAction,
								restoreRevisionAction: mutations.restoreRevisionAction,
								requestAlignment: canAlign()
									? () => {
											autoSave.debouncedAutoSave.clear();
											setAlignOpen(true);
										}
									: undefined,
								beforeVersionChange: resolveVersionChange,
							}}
						/>
						<div
							data-document-builder
							class={classnames(
								"flex flex-col overflow-clip border-x border-border bg-background",
								previewing()
									? "mb-2 rounded-b-lg md:min-h-[calc(100dvh-3.8125rem)]"
									: "mt-4 rounded-t-xl border-t max-md:mb-4 max-md:rounded-b-xl max-md:border-b md:mb-4 md:min-h-[calc(100dvh-6.375rem)]",
								{ "[--comparison-bar-height:44px]": comparison.open() },
							)}
						>
							<Show when={comparison.open()}>
								<div class="sticky top-(--document-header-bar-height) z-20">
									<DocumentComparisonBar
										comparison={comparison}
										leftKey={comparisonKey()}
										onSelectLeft={selectLeftVersion}
										leftEnd={
											<Show
												when={
													docState.collection()?.publishing.workflow &&
													docState.document()?.workflow
												}
												fallback={
													<span class="text-xs text-muted">
														{uiState.isBuilderLocked()
															? T()("documents.compare.read.only")
															: T()("documents.compare.editing")}
													</span>
												}
											>
												<WorkflowStageSelect
													collection={docState.collection()}
													stage={docState.document()?.workflow?.stage}
													editable={canUpdateWorkflow()}
													loading={
														mutations.updateWorkflowMutation.action.isPending
													}
													onChange={(stage) =>
														void mutations
															.updateWorkflowAction({ stage })
															.catch(() => undefined)
													}
												/>
											</Show>
										}
									/>
								</div>
							</Show>
							<div ref={split.observe} class="flex flex-1">
								<div
									class={classnames("flex flex-col", {
										"min-w-0 flex-1": !previewing() && !comparison.open(),
										"shrink-0": previewing(),
										"w-1/2 shrink-0": comparison.open(),
									})}
									style={
										previewing() ? { width: `${split.size()}px` } : undefined
									}
								>
									<Show when={uiState.isProposing()}>
										<DocumentProposingNotice
											collectionName={docState.collectionSingularName()}
											ownRequest={ownRequest()}
										/>
									</Show>
									<Show when={lockedForCreator()}>
										<DocumentNotice>
											{T()("requests.locked.creator")}
										</DocumentNotice>
									</Show>
									<Show
										when={
											mutations.isLoadingSavedVersion() &&
											docState.documentQuery.isError
										}
									>
										<DocumentNotice
											actions={
												<Button
													size="xs"
													variant="outline"
													loading={docState.documentQuery.isFetching}
													onClick={() => void docState.documentQuery.refetch()}
												>
													{T()("common.retry")}
												</Button>
											}
										>
											{T()("documents.saved.load.failed")}
										</DocumentNotice>
									</Show>
									<Show when={brickStore.get.contentChanged}>
										<DocumentChangedNotice
											reloading={docState.documentQuery.isFetching}
											onKeep={() => void keepEdits()}
											onReload={() => void reloadChangedContent()}
										/>
									</Show>
									<CollectionPseudoBrick
										fields={collectionFields()}
										collectionMigrationStatus={
											docState.collection()?.migrationStatus
										}
										collectionKey={docState.collectionKey()}
										documentId={docState.documentId()}
										hasFollowingSection={
											fixedBrickConfig().length > 0 ||
											builderBrickConfig().length > 0
										}
									/>
									<FixedBricks
										brickConfig={fixedBrickConfig()}
										collectionMigrationStatus={
											docState.collection()?.migrationStatus
										}
										collectionKey={docState.collectionKey()}
										documentId={docState.documentId()}
										hasFollowingSection={builderBrickConfig().length > 0}
									/>
									<BuilderBricks
										brickConfig={builderBrickConfig()}
										addLabel={docState.collection()?.details.labels.addBrick}
										collectionMigrationStatus={
											docState.collection()?.migrationStatus
										}
										collectionKey={docState.collectionKey()}
										documentId={docState.documentId()}
									/>
									<Show when={detailsBelow()}>
										<DocumentSidebar
											class="border-t border-border"
											padding="lg"
											collection={docState.collection}
											collectionKey={docState.collectionKey}
											document={docState.document}
											refs={docState.refs}
											autoSaveMetadata={mutations.autoSaveMetadata}
											documentId={docState.documentId}
											disabled={disableWorkflow}
											mutations={mutations}
											requestContext={Boolean(props.request)}
										/>
									</Show>
									<Show when={showNotices()}>
										<div class="pointer-events-none sticky bottom-6 z-30 mt-auto mb-6 flex flex-wrap justify-center gap-4 px-4 pt-6">
											<Show when={!editors.noticeOpen() && editors.holder()}>
												{(holder) => (
													<Alert
														variant="warning"
														appearance="floating"
														class="pointer-events-auto"
													>
														{holder().self
															? T()("documents.held.self.view.only")
															: T()("documents.held.view.only", {
																	name: helpers.formatUserName(
																		holder().user,
																		"name",
																	),
																})}
														<button
															type="button"
															class="ml-3 rounded-sm font-medium text-title underline underline-offset-2 decoration-title/40 hover:decoration-title focus-ring"
															disabled={editors.takingOver()}
															aria-busy={
																editors.takingOver() ? "true" : "false"
															}
															onClick={() => void editors.takeOver()}
														>
															{editors.takingOver()
																? T()("documents.held.taking.over")
																: T()("documents.held.take.over")}
														</button>
													</Alert>
												)}
											</Show>
											<Show when={uiState.collectionNeedsMigrating()}>
												<Alert
													variant="warning"
													appearance="floating"
													class="pointer-events-auto"
												>
													{T()("collections.migrations.required.message")}
												</Alert>
											</Show>
										</div>
									</Show>
								</div>
								<Switch>
									<Match when={detailsBeside()}>
										<DetailsColumn>
											<DocumentSidebar
												collection={docState.collection}
												collectionKey={docState.collectionKey}
												document={docState.document}
												refs={docState.refs}
												autoSaveMetadata={mutations.autoSaveMetadata}
												documentId={docState.documentId}
												disabled={disableWorkflow}
												mutations={mutations}
												requestContext={Boolean(props.request)}
											/>
										</DetailsColumn>
									</Match>
									<Match when={previewing()}>
										<BuilderSplitHandle split={split} />
										<div class="sticky top-(--document-header-bar-height) flex h-[calc(100dvh-var(--document-header-bar-height,0px)-0.5rem)] min-w-0 flex-1 self-start">
											<DocumentPreview
												open={previewing}
												preview={preview}
												toolbarMount={previewToolbar}
											/>
										</div>
									</Match>
									<Match when={comparison.open()}>
										<div class="min-w-0 flex-1 border-s border-border">
											<Show when={comparison.changed()}>
												<DocumentNotice
													actions={
														<Button
															size="xs"
															variant="outline"
															loading={comparison.query.isFetching}
															onClick={() => void comparison.refresh()}
														>
															{T()("documents.compare.refresh")}
														</Button>
													}
												>
													{T()("documents.compare.changed")}
												</DocumentNotice>
											</Show>
											<Show
												when={
													comparison.pinned() ||
													comparison.selected()?.versionId !== null
												}
												fallback={
													<p class="p-6 text-sm text-body">
														{T()("documents.compare.unpublished")}
													</p>
												}
											>
												<Show
													when={comparison.pinned()}
													fallback={
														<Show
															when={comparison.query.isError}
															fallback={
																<Skeleton class="grid gap-4 p-4 md:p-6">
																	<span class="skeleton block h-48 w-full" />
																	<span class="skeleton block h-24 w-full" />
																	<span class="skeleton block h-72 w-full" />
																</Skeleton>
															}
														>
															<p class="p-6 text-sm text-body">
																{T()("documents.compare.error")}
															</p>
														</Show>
													}
												>
													{(response) => (
														<ReadOnlyDocument
															store={comparison.rightStore}
															document={() => response().data}
															refs={() => response().refs}
															contentLocale={() =>
																comparison.selected()?.locale
															}
														/>
													)}
												</Show>
											</Show>
										</div>
									</Match>
								</Switch>
							</div>
							<PageLayoutCorners position="bottom" tight={previewing()} />
						</div>
					</div>
					<Show when={docState.document()}>
						{(document) => (
							<AlignDocumentModal
								onAligned={mutations.clearAutoSaveMetadata}
								open={alignOpen()}
								setOpen={setAlignOpen}
								sources={alignmentSources()}
								document={document()}
								destinationContentId={destinationContentId()}
								busy={
									uiState.isSaving() ||
									uiState.isAutoSaving() ||
									autoSave.isDraftCheckPending()
								}
								retainsRevision={
									versionType() === "latest" &&
									docState.collection()?.revisions.enabled === true
								}
								latestAccess={
									versionType() === "latest"
										? uiState.latestAccess()
										: undefined
								}
								onProposed={(requestId) => {
									const documentId = docState.documentId();
									if (documentId === undefined) return;
									navigate(
										getRequestRoute({
											requestId,
											content: {
												collectionKey: docState.collectionKey(),
												documentId,
											},
										}),
									);
								}}
								refetch={() => docState.documentQuery.refetch()}
							/>
						)}
					</Show>

					<PageBuilderModals
						hooks={{
							mutations: mutations,
							state: docState,
							uiState: uiState,
							navigationGuard: navigationGuard,
						}}
						documentLabel={documentLabel()}
					/>
					<DocumentHeldModal
						open={editors.noticeOpen()}
						holder={editors.holder()}
						takingOver={editors.takingOver()}
						error={editors.takeOverError()}
						onDismiss={editors.dismissNotice}
						onLeave={leave}
						onTakeOver={() => void editors.takeOver()}
					/>
				</PageBuilderStateProvider>
			</Match>
		</Switch>
	);
};

export default DocumentEditorPage;
