import { debounce } from "@solid-primitives/scheduled";
import type { Collection, InternalCollectionDocument } from "@types";
import { type Accessor, createEffect, createSignal, onCleanup } from "solid-js";
import { useBrickStore } from "@/hooks/useBrickStore/useBrickStore";
import type api from "@/services/api";
import brickHelpers from "@/utils/brick-helpers";

const AUTO_SAVE_DEBOUNCE_MS = 800;

export function useDocumentAutoSave(props: {
	updateSingleVersionMutation: {
		action: Pick<
			ReturnType<typeof api.documents.useUpdateSingleVersion>["action"],
			"isPending" | "mutate"
		>;
	};
	checkSingleVersionMutation: {
		action: Pick<
			ReturnType<typeof api.documents.useCheckSingleVersion>["action"],
			"isPending" | "mutate"
		>;
	};
	document: Accessor<
		Pick<InternalCollectionDocument, "id" | "versionId"> | undefined
	>;
	collection: Accessor<Pick<Collection, "key"> | undefined>;
	hasDraftSyncPermission: Accessor<boolean | undefined>;
	autoSaveActive: Accessor<boolean | undefined>;
	/** Pause drafts until the manual save and its version reload finish. */
	isSaving: Accessor<boolean | undefined>;
}) {
	const brickStore = useBrickStore();
	let debounceProgressRaf: number | undefined;
	let debounceProgressStart = 0;
	let lastAttemptedDraftCounter = 0;
	const [isDebouncePending, setIsDebouncePending] = createSignal(false);
	const [debounceProgress, setDebounceProgress] = createSignal(0);

	const buildRequestBody = () => ({
		bricks: brickHelpers.getUpsertBricks(),
		fields: brickHelpers.getCollectionPseudoBrickFields(),
	});

	const clearDebounceProgress = () => {
		if (debounceProgressRaf) {
			cancelAnimationFrame(debounceProgressRaf);
			debounceProgressRaf = undefined;
		}
		setIsDebouncePending(false);
		setDebounceProgress(0);
	};

	const tickDebounceProgress = (timestamp: number) => {
		if (!isDebouncePending()) {
			debounceProgressRaf = undefined;
			return;
		}

		const elapsed = timestamp - debounceProgressStart;
		const progress = Math.min(elapsed / AUTO_SAVE_DEBOUNCE_MS, 1);
		setDebounceProgress(progress);

		if (progress < 1) {
			debounceProgressRaf = requestAnimationFrame(tickDebounceProgress);
			return;
		}

		debounceProgressRaf = undefined;
	};

	const startDebounceProgress = () => {
		debounceProgressStart = performance.now();
		setIsDebouncePending(true);
		setDebounceProgress(0);

		if (debounceProgressRaf) cancelAnimationFrame(debounceProgressRaf);
		debounceProgressRaf = requestAnimationFrame(tickDebounceProgress);
	};

	const runDraftCheck = async (params: {
		collectionKey: string;
		documentId: number;
		versionId: number;
		requestCounter: number;
	}) => {
		try {
			await props.checkSingleVersionMutation.action.mutate({
				collectionKey: params.collectionKey,
				documentId: params.documentId,
				versionId: params.versionId,
				requestCounter: params.requestCounter,
				body: buildRequestBody(),
			});
		} catch {
			return false;
		}

		return (
			brickStore.get.autoSaveCounter === params.requestCounter &&
			props.document()?.id === params.documentId &&
			props.document()?.versionId === params.versionId
		);
	};

	const rawDebouncedDraftSync = debounce(async () => {
		clearDebounceProgress();

		const collectionKey = props.collection()?.key;
		const documentId = props.document()?.id;
		const versionId = props.document()?.versionId;
		const requestCounter = brickStore.get.autoSaveCounter;

		if (!collectionKey || !documentId || !versionId || requestCounter === 0) {
			return;
		}

		const shouldAutoSave = props.autoSaveActive() === true;

		lastAttemptedDraftCounter = requestCounter;

		const draftCheckIsCurrent = await runDraftCheck({
			collectionKey,
			documentId,
			versionId,
			requestCounter,
		});
		if (!draftCheckIsCurrent) return;
		if (
			brickStore.get.autoSavePaused ||
			brickStore.get.contentChanged ||
			props.isSaving() === true
		) {
			lastAttemptedDraftCounter = 0;
			return;
		}

		if (shouldAutoSave && brickStore.getDocumentMutated()) {
			props.updateSingleVersionMutation.action.mutate({
				collectionKey: collectionKey,
				documentId: documentId,
				versionId: versionId,
				body: {
					...buildRequestBody(),
					baseContentId: brickStore.get.baseContentId ?? undefined,
				},
			});
		}
	}, AUTO_SAVE_DEBOUNCE_MS);

	const debouncedAutoSave = Object.assign(
		() => {
			startDebounceProgress();
			rawDebouncedDraftSync();
		},
		{
			clear: () => {
				clearDebounceProgress();
				rawDebouncedDraftSync.clear();
			},
		},
	);

	createEffect(
		() => ({
			pending:
				props.updateSingleVersionMutation.action.isPending ||
				props.checkSingleVersionMutation.action.isPending ||
				props.isSaving() === true,
			dragging: brickStore.get.relationFieldDragCount > 0,
			//* changed content waits for the reader to reload or keep their edits
			paused: brickStore.get.autoSavePaused || brickStore.get.contentChanged,
			captured: brickStore.get.initialSnapshot !== null,
			counter: brickStore.get.autoSaveCounter,
			canSync: props.hasDraftSyncPermission(),
		}),
		(state) => {
			if (state.pending || state.dragging || state.paused) {
				debouncedAutoSave.clear();
				return;
			}

			// Wait for the baseline snapshot before autosaving.
			// Editor mount events can otherwise start an autosave loop.
			if (!state.captured) return;

			// Reverting to the saved content still needs a check to clear stale errors.
			if (state.counter === 0) {
				lastAttemptedDraftCounter = 0;
				return;
			}
			// Resume autosave on the next edit after a failed sync.
			if (state.counter === lastAttemptedDraftCounter) return;
			if (!state.canSync) return;

			debouncedAutoSave();
		},
	);

	onCleanup(() => {
		debouncedAutoSave.clear();
	});

	return {
		debouncedAutoSave,
		isDebouncePending,
		debounceProgress,
		isDraftCheckPending: () =>
			props.checkSingleVersionMutation.action.isPending || false,
	};
}

export type UseDocumentAutoSave = ReturnType<typeof useDocumentAutoSave>;
