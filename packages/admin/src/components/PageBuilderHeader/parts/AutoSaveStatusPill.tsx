import classNames from "classnames";
import { TbOutlineCheck, TbOutlineRotateClockwise2 } from "solid-icons/tb";
import {
	type Accessor,
	type Component,
	createEffect,
	createMemo,
	createSignal,
	onCleanup,
	Show,
} from "solid-js";
import Spinner from "@/components/Spinner/Spinner";
import type { UseDocumentAutoSave } from "@/hooks/useDocumentAutoSave/useDocumentAutoSave";
import type { UseDocumentUiState } from "@/hooks/useDocumentUiState/useDocumentUiState";
import T from "@/translations";

const MIN_SAVING_STATE_MS = 200;
const SAVED_STATE_MS = 2200;

export const AutoSaveStatusPill: Component<{
	ui: UseDocumentUiState;
	autoSave?: UseDocumentAutoSave;
	draftCheckEnabled?: Accessor<boolean | undefined>;
}> = (props) => {
	// ----------------------------------
	// State / Hooks
	let autoSaveStatusTimeout: ReturnType<typeof setTimeout> | undefined;
	let autoSaveSavingMinTimeout: ReturnType<typeof setTimeout> | undefined;
	let autoSaveSavingStartedAt = 0;
	let wasAutoSaving = false;

	const [showAutoSaveSavedState, setShowAutoSaveSavedState] =
		createSignal(false);
	const [showAutoSaveSavingState, setShowAutoSaveSavingState] =
		createSignal(false);

	// ----------------------------------
	// Memos
	const isAutoSaveMode = createMemo(() => {
		return props.ui.isAutoSaveActive?.() === true;
	});
	const showAutoSaveStatus = createMemo(() => {
		return isAutoSaveMode() || props.draftCheckEnabled?.() === true;
	});
	const autoSaveStatusLabel = createMemo(() => {
		if (showAutoSaveSavingState()) {
			return isAutoSaveMode()
				? T()("common.status.saving")
				: T()("common.status.validating");
		}
		if (showAutoSaveSavedState()) {
			return isAutoSaveMode()
				? T()("common.status.saved")
				: T()("common.status.validated");
		}
		if (!isAutoSaveMode()) return T()("builder.validation.label");
		return T()("builder.auto.save.label");
	});
	const isAutoSaveDebouncePending = createMemo(() => {
		return props.autoSave?.isDebouncePending?.() || false;
	});
	const autoSaveDebounceProgress = createMemo(() => {
		return props.autoSave?.debounceProgress?.() || 0;
	});
	const autoSaveDebounceRingOffset = createMemo(() => {
		const circumference = 2 * Math.PI * 6.5;
		return circumference * (1 - autoSaveDebounceProgress());
	});
	const showDebounceRing = createMemo(() => {
		return (
			isAutoSaveDebouncePending() &&
			!showAutoSaveSavingState() &&
			!showAutoSaveSavedState()
		);
	});

	// ----------------------------------
	// Effects
	createEffect(
		() =>
			isAutoSaveMode()
				? props.ui.isAutoSaving?.() || props.autoSave?.isDraftCheckPending?.()
				: props.autoSave?.isDraftCheckPending?.(),
		(requestPending) => {
			if (requestPending) {
				autoSaveSavingStartedAt = performance.now();
				wasAutoSaving = true;
				setShowAutoSaveSavingState(true);
				setShowAutoSaveSavedState(false);

				if (autoSaveStatusTimeout) {
					clearTimeout(autoSaveStatusTimeout);
					autoSaveStatusTimeout = undefined;
				}

				if (autoSaveSavingMinTimeout) {
					clearTimeout(autoSaveSavingMinTimeout);
					autoSaveSavingMinTimeout = undefined;
				}
				return;
			}

			if (wasAutoSaving) {
				const elapsed = performance.now() - autoSaveSavingStartedAt;
				const remaining = Math.max(0, MIN_SAVING_STATE_MS - elapsed);

				autoSaveSavingMinTimeout = setTimeout(() => {
					wasAutoSaving = false;
					setShowAutoSaveSavingState(false);
					setShowAutoSaveSavedState(true);

					autoSaveStatusTimeout = setTimeout(() => {
						setShowAutoSaveSavedState(false);
					}, SAVED_STATE_MS);
				}, remaining);
			}
		},
	);

	onCleanup(() => {
		if (autoSaveStatusTimeout) clearTimeout(autoSaveStatusTimeout);
		if (autoSaveSavingMinTimeout) clearTimeout(autoSaveSavingMinTimeout);
	});

	// ----------------------------------
	// Render
	return (
		<Show when={showAutoSaveStatus()}>
			<div class="fixed bottom-4 right-[calc(var(--spacing-agent-panel)+--spacing(4))] md:bottom-6 md:right-[calc(var(--spacing-agent-panel)+--spacing(8.5))] z-36 pointer-events-none">
				<div class="relative">
					<div
						class={classNames(
							"inline-flex items-center rounded-full border px-2.5 py-1.5 text-xs font-medium shadow-raised backdrop-blur-sm transition-[opacity,transform,background-color,border-color,color] duration-300",
							{
								"border-primary-low-border bg-primary-low text-primary-low-foreground opacity-100":
									showAutoSaveSavingState(),
								"border-success-low-border bg-success-low text-success-low-foreground opacity-100":
									showAutoSaveSavedState(),
								"border-border bg-background/90 text-body opacity-85":
									showDebounceRing(),
								"border-border bg-background/85 text-body opacity-45":
									!showDebounceRing() &&
									!showAutoSaveSavingState() &&
									!showAutoSaveSavedState(),
							},
						)}
						aria-live="polite"
					>
						<div
							class={classNames(
								"relative flex items-center justify-center h-4 w-4 mr-1.5",
							)}
						>
							<Show when={showDebounceRing()}>
								<svg
									class="absolute left-1/2 top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 -rotate-90"
									viewBox="0 0 20 20"
									aria-hidden="true"
								>
									<circle
										cx="10"
										cy="10"
										r="6.5"
										fill="none"
										stroke="currentColor"
										stroke-width="2"
										stroke-linecap="round"
										stroke-dasharray={String(2 * Math.PI * 6.5)}
										stroke-dashoffset={autoSaveDebounceRingOffset()}
										class="opacity-70"
									/>
								</svg>
							</Show>
							<div
								class={classNames(
									"absolute inset-0 flex items-center justify-center transition-opacity duration-150",
									{
										"opacity-0": showDebounceRing(),
										"opacity-100": !showDebounceRing(),
									},
								)}
							>
								<Show
									when={showAutoSaveSavingState()}
									fallback={
										<Show
											when={showAutoSaveSavedState()}
											fallback={
												<TbOutlineRotateClockwise2
													size={10}
													class="opacity-70"
												/>
											}
										>
											<TbOutlineCheck size={10} />
										</Show>
									}
								>
									<Spinner size="sm" />
								</Show>
							</div>
						</div>
						<span>{autoSaveStatusLabel()}</span>
					</div>
				</div>
			</div>
		</Show>
	);
};
