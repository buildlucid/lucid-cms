import { useNavigate } from "@solidjs/router";
import { useQueryClient } from "@tanstack/solid-query";
import type {
	BrickError,
	Collection,
	DocumentVersionType,
	DocumentVersionUpdateResponse,
	ErrorResponse,
	FieldError,
	InternalCollectionDocument,
} from "@types";
import {
	type Accessor,
	createEffect,
	createMemo,
	createSignal,
	flush,
	onCleanup,
} from "solid-js";
import { useBrickStore } from "@/hooks/useBrickStore/useBrickStore";
import api from "@/services/api";
import { queryKeys } from "@/services/query-keys";
import brickHelpers from "@/utils/brick-helpers";
import { getBodyError } from "@/utils/error-helpers";
import { getDocumentRoute, getRequestRoute } from "@/utils/route-helpers";

export function useDocumentMutations(props: {
	collection: Accessor<Collection | undefined>;
	collectionKey: () => string;
	documentId: () => number | undefined;
	collectionSingularName: () => string;
	version: Accessor<"latest" | string>;
	mode: "create" | "edit" | "revisions";
	document?: () => InternalCollectionDocument | undefined;
	versionId: () => number | undefined;
	/** Called when a save is refused because another tab took over the document. */
	onHeld?: () => void;
}) {
	// ----------------------------------------
	// State & Hooks
	const brickStore = useBrickStore();
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	let latestAutoSaveRequestCounter: number | null = null;
	let latestAutoSaveSnapshot: ReturnType<
		typeof brickStore.get.createSnapshotFromPayload
	> | null = null;
	//* Snapshot the submitted edits so later edits stay unsaved.
	let pendingVersionSave: {
		counter: number;
		snapshot: ReturnType<typeof brickStore.get.createSnapshotFromPayload>;
		versionId: number | null | undefined;
	} | null = null;
	//* Track the replaced version until the new one loads.
	const [replacedVersion, setReplacedVersion] = createSignal<{
		collectionKey: string;
		documentId: number;
		versionId: number;
	} | null>(null);
	const [autoSaveMetadata, setAutoSaveMetadata] =
		createSignal<DocumentVersionUpdateResponse | null>(null);
	//* Late saves must leave the next document's brick store alone.
	let editorOpen = true;

	// ----------------------------------------
	// Queries & Mutations
	const createDocumentMutation = api.documents.useCreateSingle({
		onSuccess: (data) => {
			clearSaveErrors();
			brickStore.get.captureInitialSnapshot();
			//* applied now, so the navigation guard sees the saved state rather than the edits it replaced
			flush();
			navigate(
				getDocumentRoute("edit", {
					collectionKey: props.collectionKey(),
					documentId: data.data.id,
					version: props.version(),
				}),
			);
			queryClient.invalidateQueries({
				queryKey: queryKeys.collections.all(),
			});
			return;
		},
		onError: (errors) => {
			showSaveErrors(errors);
		},
		getCollectionName: props.collectionSingularName,
	});

	const requestDocumentMutation = api.documents.useRequestSingle({
		onSuccess: (data) => {
			clearSaveErrors();
			brickStore.get.captureInitialSnapshot();
			flush();
			navigate(getRequestRoute({ requestId: data.data.requestId }));
		},
		onError: (errors) => {
			showSaveErrors(errors);
		},
		getCollectionName: props.collectionSingularName,
	});

	//* the proposal holds the changes now, so the editor carries on in it
	const proposeMutation = api.documents.useProposeSingle({
		onSuccess: (data) => {
			clearSaveErrors();
			brickStore.get.captureInitialSnapshot();
			flush();
			const documentId = props.documentId();
			if (documentId === undefined) return;
			navigate(
				getRequestRoute({
					requestId: data.data.requestId,
					content: { collectionKey: props.collectionKey(), documentId },
				}),
			);
		},
		onError: (errors) => {
			if (errors?.status === 409) {
				brickStore.set((state) => {
					state.contentChanged = true;
				});
			}
			showSaveErrors(errors);
		},
	});

	const createSingleVersionMutation = api.documents.useCreateSingleVersion({
		onMutate: (params) => {
			pendingVersionSave = {
				counter: brickStore.get.autoSaveCounter,
				snapshot: brickStore.get.createSnapshotFromPayload(params.body),
				versionId: props.document?.()?.versionId,
			};
		},
		onSuccess: (_data, params) => {
			const request = pendingVersionSave;
			pendingVersionSave = null;
			if (!isCurrentSave(params)) return;

			clearSaveErrors();
			//* Take the content ID from the refreshed version because the save response omits it.
			const shown = props.document?.();
			const replaced = request?.versionId;
			const loaded =
				props.version() === "latest" &&
				shown !== undefined &&
				shown.versionId !== replaced;
			brickStore.set((state) => {
				state.baseContentId = loaded ? shown.contentId : null;
			});
			if (!loaded && replaced) {
				setReplacedVersion({
					collectionKey: params.collectionKey,
					documentId: params.documentId,
					versionId: replaced,
				});
			}
			if (request && brickStore.get.autoSaveCounter !== request.counter) {
				brickStore.get.captureInitialSnapshot(request.snapshot);
				return;
			}
			brickStore.get.captureInitialSnapshot();
		},
		onError: (errors, params) => {
			pendingVersionSave = null;
			if (!isCurrentSave(params)) return;
			if (errors?.code === "document_held") {
				props.onHeld?.();
				return;
			}
			if (errors?.status === 409) {
				brickStore.set((state) => {
					state.contentChanged = true;
				});
			}
			showSaveErrors(errors);
		},
		getCollectionName: props.collectionSingularName,
	});

	const updateSingleVersionMutation = api.documents.useUpdateSingleVersion({
		onMutate: (params) => {
			latestAutoSaveRequestCounter = brickStore.get.autoSaveCounter;
			latestAutoSaveSnapshot = brickStore.get.createSnapshotFromPayload(
				params.body,
			);
		},
		onSuccess: (data, params) => {
			const requestCounter = latestAutoSaveRequestCounter;
			const requestSnapshot = latestAutoSaveSnapshot;
			latestAutoSaveRequestCounter = null;
			latestAutoSaveSnapshot = null;

			if (
				!isCurrentSave(params) ||
				params.versionId !== props.document?.()?.versionId
			) {
				return;
			}

			clearSaveErrors();
			brickStore.set((state) => {
				state.baseContentId = data.data.contentId;
			});
			setAutoSaveMetadata(data.data);

			// If new edits landed after this autosave started, keep the current
			// edit counter active, but advance the saved baseline to the payload
			// that reached the server. This catches add-then-remove races where
			// local state returns to the old baseline while the server saved the
			// in-flight payload.
			if (requestCounter === null) return;
			if (brickStore.get.autoSaveCounter !== requestCounter) {
				if (requestSnapshot) {
					brickStore.get.captureInitialSnapshot(requestSnapshot);
				}
				return;
			}

			// autoSaveCounter is a monotonic edit version for the active editor
			// session. The dirty snapshot, not a counter reset, represents saved.
			brickStore.get.captureInitialSnapshot();
		},
		onError: (errors, params) => {
			latestAutoSaveRequestCounter = null;
			latestAutoSaveSnapshot = null;
			if (!isCurrentSave(params)) return;
			if (errors?.code === "document_held") {
				props.onHeld?.();
				return;
			}
			if (errors?.status === 409) {
				brickStore.set((state) => {
					state.contentChanged = true;
				});
			}
			showSaveErrors(errors);
		},
		getCollectionName: props.collectionSingularName,
	});

	const checkSingleVersionMutation = api.documents.useCheckSingleVersion({
		onSuccess: (data, params) => {
			if (!isCurrentDraftCheck(params)) return;
			clearSaveErrors();
			brickStore.get.mergeDraftCheckResponse(data.data);
		},
		onError: (errors, params) => {
			if (!isCurrentDraftCheck(params)) return;
			showSaveErrors(errors);
		},
	});

	const publishMutation = api.documents.usePublishSingle();

	const updateWorkflowMutation = api.documents.useUpdateWorkflow({
		silent: true,
	});

	//* a revision proposed in a request opens its proposal, otherwise latest shows what was restored
	const restoreRevision = api.documents.useRestoreRevision({
		onSuccess: (data) => {
			clearSaveErrors();
			const documentId = props.documentId();
			navigate(
				data.data.requestId !== null && documentId !== undefined
					? getRequestRoute({
							requestId: data.data.requestId,
							content: { collectionKey: props.collectionKey(), documentId },
						})
					: getDocumentRoute("edit", {
							collectionKey: props.collectionKey(),
							documentId,
							version: "latest",
						}),
			);
		},
		onError: () => {
			clearSaveErrors();
		},
		getCollectionName: props.collectionSingularName,
	});

	// ----------------------------------------
	// Memos
	/** The save returned, but its new version has yet to load. */
	const isLoadingSavedVersion = createMemo(() => {
		const replaced = replacedVersion();
		return (
			replaced !== null &&
			replaced.collectionKey === props.collectionKey() &&
			replaced.documentId === props.documentId() &&
			props.version() === "latest" &&
			replaced.versionId === props.document?.()?.versionId
		);
	});

	// ----------------------------------------
	// Functions
	/** Checks that the save still belongs to the open document. */
	const isCurrentSave = (params: {
		collectionKey: string;
		documentId: number;
	}) =>
		editorOpen &&
		params.collectionKey === props.collectionKey() &&
		params.documentId === props.documentId();
	/** Checks that a draft response matches the current version and edits. */
	const isCurrentDraftCheck = (params: {
		collectionKey: string;
		documentId: number;
		versionId: number;
		requestCounter?: number;
	}) =>
		isCurrentSave(params) &&
		params.versionId === props.document?.()?.versionId &&
		(params.requestCounter === undefined ||
			params.requestCounter === brickStore.get.autoSaveCounter);
	const clearSaveErrors = () => {
		brickStore.set((state) => {
			state.fieldsErrors = [];
			state.brickErrors = [];
		});
	};
	/** Shows the field and brick errors a refused save came back with. */
	const showSaveErrors = (errors: ErrorResponse | undefined) => {
		brickStore.set((state) => {
			state.fieldsErrors = getBodyError<FieldError[]>("fields", errors) || [];
			state.brickErrors = getBodyError<BrickError[]>("bricks", errors) || [];
		});
	};

	const autoSaveDocument = async (versionId: number) => {
		updateSingleVersionMutation.action.mutate({
			collectionKey: props.collectionKey(),
			documentId: props.documentId() as number,
			versionId: versionId,
			body: {
				bricks: brickHelpers.getUpsertBricks(),
				fields: brickHelpers.getCollectionPseudoBrickFields(),
			},
		});
	};

	const upsertDocumentAction = async () => {
		//* nothing is sent again once the changes are saved, eg. by auto-save
		if (props.mode !== "create" && !brickStore.getDocumentMutated()) return;
		if (props.mode === "create") {
			createDocumentMutation.action.mutate({
				collectionKey: props.collectionKey(),
				body: {
					bricks: brickHelpers.getUpsertBricks(),
					fields: brickHelpers.getCollectionPseudoBrickFields(),
				},
			});
		} else if (props.version() === "proposal") {
			const documentId = props.documentId();
			const versionId = props.document?.()?.versionId;
			if (
				documentId === undefined ||
				versionId === undefined ||
				versionId === null
			) {
				return;
			}
			updateSingleVersionMutation.action.mutate({
				collectionKey: props.collectionKey(),
				documentId,
				versionId,
				body: {
					bricks: brickHelpers.getUpsertBricks(),
					fields: brickHelpers.getCollectionPseudoBrickFields(),
					baseContentId: brickStore.get.baseContentId ?? undefined,
				},
			});
		} else {
			createSingleVersionMutation.action.mutate({
				collectionKey: props.collectionKey(),
				documentId: props.documentId() as number,
				body: {
					bricks: brickHelpers.getUpsertBricks(),
					fields: brickHelpers.getCollectionPseudoBrickFields(),
					baseContentId: brickStore.get.baseContentId ?? undefined,
				},
			});
		}
	};

	/** Requests the new document through a create request instead of creating it. Opens the request once requested. */
	const requestDocumentAction = (title: string) => {
		requestDocumentMutation.action.mutate({
			collectionKey: props.collectionKey(),
			body: {
				title,
				bricks: brickHelpers.getUpsertBricks(),
				fields: brickHelpers.getCollectionPseudoBrickFields(),
			},
		});
	};

	/** Proposes the builder's changes to latest in a new or open update request, then opens its proposal. */
	const proposeDocumentAction = (
		request: { title: string } | { id: number },
	) => {
		const documentId = props.documentId();
		if (documentId === undefined) return;
		proposeMutation.action.mutate({
			collectionKey: props.collectionKey(),
			documentId,
			body: {
				request,
				bricks: brickHelpers.getUpsertBricks(),
				fields: brickHelpers.getCollectionPseudoBrickFields(),
				baseContentId: brickStore.get.baseContentId ?? undefined,
			},
		});
	};

	const publishDocumentAction = async (environment: DocumentVersionType) => {
		const id = props.documentId();
		if (id === undefined) return;
		await publishMutation.action.mutate({
			collectionKey: props.collectionKey(),
			id,
			body: {
				environment,
				sourceVersionId: props.document?.()?.versions.latest?.id,
			},
		});
	};

	/** Restores a revision to latest, or proposes it in a new update request when given its title. */
	const restoreRevisionAction = async (
		versionIdOverride?: number,
		request?: { title: string },
	) => {
		const versionId = versionIdOverride ?? props.versionId();
		const documentId = props.documentId();
		if (versionId === undefined) {
			console.error("No version ID found.");
			return;
		}
		if (documentId === undefined) {
			console.error("No document ID found.");
			return;
		}

		const res = await restoreRevision.action.mutate({
			collectionKey: props.collectionKey(),
			id: documentId,
			versionId: versionId,
			body: request ? { request } : undefined,
		});

		return res;
	};

	const updateWorkflowAction = async (body: {
		stage?: string;
		assigneeIds?: number[];
	}) => {
		if (props.documentId() === undefined) {
			console.error("No document ID found.");
			return;
		}

		return await updateWorkflowMutation.action.mutate({
			collectionKey: props.collectionKey(),
			id: props.documentId() as number,
			body: { ...body, versionId: props.document?.()?.versionId ?? undefined },
		});
	};

	// ----------------------------------------
	// Effects
	createEffect(
		() => [props.documentId(), props.versionId()],
		() => {
			setAutoSaveMetadata(null);
		},
	);
	onCleanup(() => {
		editorOpen = false;
	});

	// ----------------------------------------
	// Return
	return {
		createDocumentMutation,
		requestDocumentMutation,
		proposeMutation,
		createSingleVersionMutation,
		updateSingleVersionMutation,
		checkSingleVersionMutation,
		publishMutation,
		updateWorkflowMutation,
		upsertDocumentAction,
		requestDocumentAction,
		proposeDocumentAction,
		publishDocumentAction,
		autoSaveDocument,
		autoSaveMetadata,
		clearAutoSaveMetadata: () => setAutoSaveMetadata(null),
		isLoadingSavedVersion,
		restoreRevision,
		restoreRevisionAction,
		updateWorkflowAction,
	};
}

export type UseDocumentMutations = ReturnType<typeof useDocumentMutations>;
