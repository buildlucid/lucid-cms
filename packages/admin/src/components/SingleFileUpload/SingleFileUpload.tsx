import type {
	ErrorResult,
	Media,
	MediaCropState,
	MediaVideoSource,
} from "@types";
import classNames from "classnames";
import {
	TbOutlineFile,
	TbOutlineRotate,
	TbOutlineUpload,
	TbOutlineWand,
} from "solid-icons/tb";
import {
	type Component,
	createEffect,
	createMemo,
	createSignal,
	For,
	Match,
	Show,
	Switch,
} from "solid-js";
import ActionIcon, {
	type ActionIconName,
} from "@/components/ActionIcon/ActionIcon";
import ActionMenu, {
	type ActionMenuProps,
} from "@/components/ActionMenu/ActionMenu";
import AudioPill from "@/components/AudioPill/AudioPill";
import { FieldFeedback } from "@/components/FieldFeedback/FieldFeedback";
import FocalPointEditorModal, {
	type FocalPoint,
} from "@/components/FocalPointEditorModal/FocalPointEditorModal";
import { FormLabel } from "@/components/FormLabel/FormLabel";
import MediaStatusPreview from "@/components/MediaStatusPreview/MediaStatusPreview";
import ProgressBar from "@/components/ProgressBar/ProgressBar";
import Tooltip from "@/components/Tooltip/Tooltip";
import VideoPlayer from "@/components/VideoPlayer/VideoPlayer";
import { useHdrScreen } from "@/hooks/useHdrScreen/useHdrScreen";
import T from "@/translations";
import helpers from "@/utils/helpers";

export type SingleFileUploadMediaGeneration = {
	state: {
		/** Names the media type it generates, eg. "Generate image". */
		label: string;
		loading: boolean;
		disabled: boolean;
		disabledClickable: boolean;
		tooltip: string;
	};
	callbacks: {
		open: () => void;
	};
};

export type SingleFileUploadImageCrop = {
	state: {
		disabled: boolean;
		tooltip: string;
		hasCrop: boolean;
	};
	callbacks: {
		open: () => void;
		remove: () => void;
	};
};

export interface SingleFileUploadProps {
	id: string;

	state: {
		value: File | null;
		setValue: (_value: File | null) => void;
		removedCurrent: boolean;
		setRemovedCurrent: (_value: boolean) => void;
	};
	currentFile?: {
		status?: Media["status"];
		type?: Media["type"];
		url?: string;
		sources?: MediaVideoSource[];
		focalPointUrl?: string;
		originalUrl?: string;
		originalPreviewUrl?: string;
		originalFocalPointUrl?: string;
		/** URL for the full-range preview on supported displays. */
		hdrUrl?: string;
		name?: string;
		mimeType?: string | null;
		origin?: Media["origin"];
		width?: number | null;
		height?: number | null;
		focalPoint?: FocalPoint | null;
		originalFocalPoint?: FocalPoint | null;
		crop?: MediaCropState;
	};
	focalPoint?: {
		value: FocalPoint | null;
		setValue: (_value: FocalPoint | null) => void;
	};
	disableRemoveCurrent?: boolean;

	name: string;
	copy?: {
		label?: string;
		describedBy?: string;
	};
	accept?: string;
	required?: boolean;
	disabled?: boolean;
	progress?: {
		active: boolean;
		value: number;
	};
	errors?: ErrorResult;
	localized?: boolean;
	altLocaleError?: boolean;
	mediaGeneration?: SingleFileUploadMediaGeneration;
	imageCrop?: SingleFileUploadImageCrop;
	pendingChange?: {
		reset: () => void;
	};
}

export const SingleFileUpload: Component<SingleFileUploadProps> = (props) => {
	// ------------------------------------
	// State
	const [getDragOver, setDragOver] = createSignal<boolean>(false);

	// ------------------------------------
	// Refs
	let inputRef: HTMLInputElement | undefined;

	// ------------------------------------
	// Functions
	const clearFile = () => {
		props.state.setValue(null);
		props.state.setRemovedCurrent(true);
	};
	const undoToCurrentFile = () => {
		props.state.setValue(null);
		props.state.setRemovedCurrent(false);
	};
	const openFileBrowser = () => {
		if (inputRef) {
			inputRef.click();
		}
	};
	const downloadFile = () => {
		const url = props.currentFile?.url?.includes("?")
			? props.currentFile.url.split("?")[0]
			: props.currentFile?.url;
		window.open(url, "_blank");
	};
	const uploadFile = () => {
		clearFile();
		openFileBrowser();
	};
	const fileMatchesAccept = (file: File) => {
		if (!props.accept) return true;

		return props.accept.split(",").some((accept) => {
			const value = accept.trim().toLowerCase();
			if (!value) return false;
			if (value.startsWith(".")) {
				return file.name.toLowerCase().endsWith(value);
			}
			if (value.endsWith("/*")) {
				return file.type.toLowerCase().startsWith(value.slice(0, -1));
			}
			return file.type.toLowerCase() === value;
		});
	};
	const selectFile = (file: File) => {
		if (!fileMatchesAccept(file)) return;

		props.state.setValue(file);
		props.state.setRemovedCurrent(false);
	};

	// ------------------------------------
	// Effects
	createEffect(
		() => props.state.value === null,
		(cleared) => {
			if (cleared && inputRef) {
				inputRef.value = "";
			}
		},
	);

	// ------------------------------------
	// Memos
	const showState = createMemo(() => {
		// return: new-file, no-file, current-file
		if (props.state.value !== null) {
			return "new-file";
		}

		if (props.state.removedCurrent && props.state.value === null) {
			return "no-file";
		}

		if (props.state.value === null && props.currentFile !== undefined) {
			return "current-file";
		}

		return "no-file";
	});
	const fileType = createMemo(() => {
		return helpers.getMediaType(props.state.value?.type as string);
	});

	// ------------------------------------
	// Render
	return (
		<div class={"w-full"}>
			<FormLabel
				id={props.id}
				label={props.copy?.label}
				description={props.copy?.describedBy}
				required={props.required}
				altLocaleError={props.altLocaleError}
				localized={props.localized}
				theme="basic"
			/>
			<input
				ref={inputRef}
				type="file"
				name={props.name}
				id={props.id}
				accept={props.accept}
				class="hidden"
				onChange={(e) => {
					if (e.currentTarget.files?.length) {
						selectFile(e.currentTarget.files[0]);
						e.currentTarget.value = "";
					} else {
						props.state.setValue(null);
						props.state.setRemovedCurrent(true);
					}
				}}
			/>
			<div
				class={classNames(
					"w-full border-border border h-80 rounded-md relative overflow-hidden",
					{
						"border-dashed border-2": showState() === "no-file",
						"border-primary": getDragOver(),
					},
				)}
				onDragOver={(e) => {
					e.preventDefault();
					setDragOver(true);
				}}
				onDrop={(e) => {
					e.preventDefault();
					if (e.dataTransfer?.files.length) {
						selectFile(e.dataTransfer.files[0]);
					}
					setDragOver(false);
				}}
				onDragLeave={(e) => {
					e.preventDefault();
					setDragOver(false);
				}}
			>
				<Switch>
					<Match when={showState() === "new-file"}>
						<FilePreviewScreen
							data={{
								url: URL.createObjectURL(props.state.value as File),
								type: fileType(),
								name: props.state.value?.name as string,
							}}
							progress={props.progress}
							focalPoint={props.focalPoint}
							pendingChange={props.pendingChange}
							actions={{
								clearFile,
								uploadFile,
								mediaGeneration: props.mediaGeneration,
								imageCrop: props.imageCrop,
							}}
						/>
					</Match>
					<Match when={showState() === "no-file"}>
						<div class="w-full h-full flex justify-center items-center flex-col p-4 md:p-6">
							<TbOutlineUpload size="18" class="mx-auto text-muted mb-2" />
							<p class="text-center text-sm font-medium text-subtitle">
								{T()("media.upload.drop.or")}{" "}
								<button
									type="button"
									onClick={openFileBrowser}
									class="rounded-sm text-primary font-medium hover:text-primary-hover"
								>
									{T()("media.upload.drop.here")}
								</button>
							</p>
							<Show when={props.currentFile !== undefined}>
								<div class="mt-5 text-center flex flex-col items-center">
									<Show when={props.disableRemoveCurrent !== true}>
										<p class="text-sm">
											{T()("media.file.blank.removes.file.help")}
										</p>
									</Show>

									<button
										type="button"
										onClick={undoToCurrentFile}
										class="rounded-sm text-muted font-medium text-sm flex items-center mt-2 hover:text-title"
									>
										<TbOutlineRotate class="mr-2 text-sm" />
										<Switch fallback={"keep current file"}>
											<Match when={props.disableRemoveCurrent === true}>
												{T()("media.file.back.to.current")}
											</Match>
										</Switch>
									</button>
								</div>
							</Show>
						</div>
					</Match>
					<Match when={showState() === "current-file"}>
						<FilePreviewScreen
							data={{
								status: props.currentFile?.status,
								url: props.currentFile?.url as string,
								sources: props.currentFile?.sources,
								focalPointUrl: props.currentFile?.focalPointUrl,
								hdrUrl: props.currentFile?.hdrUrl,
								type: props.currentFile?.type as Media["type"],
								name: props.currentFile?.name as string,
								width: props.currentFile?.width,
								height: props.currentFile?.height,
							}}
							progress={props.progress}
							focalPoint={props.focalPoint}
							pendingChange={props.pendingChange}
							actions={{
								clearFile: props.disableRemoveCurrent ? undefined : clearFile,
								downloadFile,
								uploadFile,
								mediaGeneration: props.mediaGeneration,
								imageCrop: props.imageCrop,
							}}
						/>
					</Match>
				</Switch>
			</div>
			<Show
				when={showState() === "no-file" ? props.mediaGeneration : undefined}
			>
				{(mediaGeneration) => (
					<div class="mt-2">
						<Tooltip
							type="button"
							class={classNames(
								"relative inline-flex h-9 w-full items-center justify-center gap-2 rounded-md border border-border bg-input px-3 text-sm font-medium text-subtitle transition-colors hover:border-body/25 hover:bg-card-hover hover:text-title focus-ring disabled:cursor-not-allowed disabled:opacity-50",
								{
									"cursor-not-allowed opacity-70":
										mediaGeneration().state.disabled,
								},
							)}
							disabled={
								mediaGeneration().state.disabled &&
								!mediaGeneration().state.disabledClickable
							}
							content={mediaGeneration().state.tooltip}
							aria-label={mediaGeneration().state.label}
							aria-disabled={
								mediaGeneration().state.disabled ? "true" : undefined
							}
							aria-busy={mediaGeneration().state.loading ? "true" : undefined}
							onClick={(event) => {
								event.preventDefault();
								event.stopPropagation();
								mediaGeneration().callbacks.open();
							}}
						>
							<Show when={mediaGeneration().state.loading}>
								<span class="loading-overlay" aria-hidden="true" />
							</Show>
							<TbOutlineWand size={14} aria-hidden="true" />
							<span>{mediaGeneration().state.label}</span>
						</Tooltip>
					</div>
				)}
			</Show>
			<FieldFeedback
				id={props.id}
				describedBy={props.copy?.describedBy}
				errors={props.errors}
			/>
		</div>
	);
};

interface FilePreviewScreenProps {
	data: {
		status?: Media["status"];
		url: string;
		sources?: MediaVideoSource[];
		focalPointUrl?: string;
		hdrUrl?: string;
		type: Media["type"];
		name: string;
		width?: number | null;
		height?: number | null;
	};
	progress?: {
		active: boolean;
		value: number;
	};
	focalPoint?: {
		value: FocalPoint | null;
		setValue: (_value: FocalPoint | null) => void;
	};
	pendingChange?: {
		reset: () => void;
	};
	actions: {
		clearFile?: () => void;
		downloadFile?: () => void;
		uploadFile: () => void;
		mediaGeneration?: SingleFileUploadMediaGeneration;
		imageCrop?: SingleFileUploadImageCrop;
	};
}

const FilePreviewScreen: Component<FilePreviewScreenProps> = (props) => {
	// ------------------------------------
	// State
	const [focalEditorOpen, setFocalEditorOpen] = createSignal(false);
	const [renderNativeMedia, setRenderNativeMedia] = createSignal(false);
	const [showHdr, setShowHdr] = createSignal(true);
	const hdrScreen = useHdrScreen();

	// ------------------------------------
	// Memos
	const isReady = createMemo(
		() => props.data.status === undefined || props.data.status === "ready",
	);
	const hdrUrl = createMemo(() =>
		hdrScreen() ? props.data.hdrUrl : undefined,
	);
	const showFocalPoint = createMemo(
		() =>
			isReady() &&
			props.data.type === "image" &&
			props.focalPoint !== undefined,
	);
	const quickActions = createMemo<PreviewQuickAction[]>(() => {
		const mediaGeneration = props.actions.mediaGeneration;
		return [
			{
				label: T()("media.file.pending.reset"),
				icon: "restore" as const,
				show: props.pendingChange !== undefined,
				onClick: () => props.pendingChange?.reset(),
			},
			{
				label: T()("media.crop.action"),
				icon: "crop" as const,
				show: isReady() && props.actions.imageCrop !== undefined,
				disabled: props.actions.imageCrop?.state.disabled,
				onClick: () => props.actions.imageCrop?.callbacks.open(),
			},
			{
				label: T()("media.crop.remove"),
				icon: "trash" as const,
				show: isReady() && props.actions.imageCrop?.state.hasCrop === true,
				disabled: props.actions.imageCrop?.state.disabled,
				onClick: () => props.actions.imageCrop?.callbacks.remove(),
			},
			...(mediaGeneration && isReady()
				? [
						{
							label: mediaGeneration.state.label,
							icon: "sparkle" as const,
							disabled:
								mediaGeneration.state.disabled &&
								!mediaGeneration.state.disabledClickable,
							loading: mediaGeneration.state.loading,
							onClick: () => mediaGeneration.callbacks.open(),
						},
					]
				: []),
			{
				label: T()("media.file.replace"),
				icon: "upload" as const,
				onClick: () => props.actions.uploadFile(),
			},
		].filter((action) => action.show !== false);
	});
	const overflowActions = createMemo<ActionMenuProps["actions"]>(() => {
		return [
			{
				label: T()("common.preview"),
				type: "button" as const,
				icon: "eye" as const,
				show: isReady() && props.actions.downloadFile !== undefined,
				onClick: () => props.actions.downloadFile?.(),
				sortOrder: 0,
			},
			{
				label: T()("media.hdr.show"),
				type: "checkbox" as const,
				icon: "hdr" as const,
				checked: showHdr(),
				show: hdrUrl() !== undefined,
				onClick: () => setShowHdr((value) => !value),
				sortOrder: 20,
			},
			{
				label: T()("media.focal.point.label"),
				type: "button" as const,
				icon: "bullseye" as const,
				show: showFocalPoint(),
				onClick: () => setFocalEditorOpen(true),
				sortOrder: 30,
			},
			{
				label: T()("common.remove"),
				type: "button" as const,
				icon: "trash" as const,
				show: props.actions.clearFile !== undefined,
				onClick: () => props.actions.clearFile?.(),
				variant: "danger" as const,
				sortOrder: 70,
			},
		];
	});

	// ------------------------------------
	// Effects
	createEffect(
		() => {
			props.data.type;
			props.data.url;
			return isReady();
		},
		(ready) => {
			setRenderNativeMedia(false);
			if (!ready) return;

			let secondFrame: number | undefined;
			const firstFrame = requestAnimationFrame(() => {
				secondFrame = requestAnimationFrame(() => {
					setRenderNativeMedia(true);
				});
			});

			return () => {
				cancelAnimationFrame(firstFrame);
				if (secondFrame !== undefined) cancelAnimationFrame(secondFrame);
			};
		},
	);

	// ------------------------------------
	// Render
	return (
		<div class="group relative w-full h-full flex justify-center items-center flex-col">
			<Show when={showFocalPoint()}>
				<FocalPointEditorModal
					state={{
						open: focalEditorOpen(),
						setOpen: setFocalEditorOpen,
					}}
					src={props.data.focalPointUrl ?? props.data.url}
					alt={props.data.name}
					dimensions={{
						width: props.data.width,
						height: props.data.height,
					}}
					value={props.focalPoint?.value ?? null}
					onSave={(value) => props.focalPoint?.setValue(value)}
				/>
			</Show>
			<div class="absolute right-3 top-3 z-30 flex max-w-[calc(100%-24px)] flex-wrap items-center justify-end gap-1">
				<div class="order-2">
					<ActionMenu actions={overflowActions()} placement="bottom-end" />
				</div>
				<div class="order-1 flex flex-wrap items-center justify-end gap-1 opacity-100 transition-opacity duration-200 md:pointer-events-none md:opacity-0 md:group-focus-within:pointer-events-auto md:group-focus-within:opacity-100 md:group-hover:pointer-events-auto md:group-hover:opacity-100">
					<For each={quickActions()}>
						{(action) => <PreviewActionButton action={action} />}
					</For>
				</div>
			</div>
			<Show
				when={!isReady()}
				fallback={
					<Switch
						fallback={
							<div
								class={classNames(
									"w-full h-full relative z-10 bg-input flex flex-col justify-center items-center",
								)}
							>
								<TbOutlineFile class="w-10 h-10 mx-auto text-muted mb-5" />
								<Show when={props.data.name}>
									<p class="text-center text-sm font-medium text-subtitle">
										{props.data.name}
									</p>
								</Show>
							</div>
						}
					>
						<Match when={props.data.type === "image"}>
							<div
								class={classNames(
									"w-full h-full relative z-10 p-4 rectangle-background",
								)}
							>
								<img
									src={hdrUrl() ?? props.data.url}
									alt={props.data.name}
									class={classNames(
										"w-full h-full object-contain z-10 relative",
										{
											"[dynamic-range-limit:standard]":
												hdrUrl() !== undefined && !showHdr(),
										},
									)}
								/>
							</div>
						</Match>
						<Match when={props.data.type === "video"}>
							<div
								class={classNames(
									"w-full h-full relative z-10 bg-input rectangle-background",
								)}
							>
								<Show when={renderNativeMedia()}>
									<VideoPlayer
										src={props.data.url}
										sources={props.data.sources}
										class="w-full h-full object-contain z-10 relative"
										controls
										preload="auto"
									/>
								</Show>
							</div>
						</Match>
						<Match when={props.data.type === "audio"}>
							<div
								class={classNames(
									"w-full h-full relative z-10 bg-input flex justify-center items-center",
								)}
							>
								<Show when={renderNativeMedia()}>
									<AudioPill
										src={props.data.url}
										label={props.data.name}
										class="w-2/3 max-w-96"
									/>
								</Show>
							</div>
						</Match>
					</Switch>
				}
			>
				<MediaStatusPreview status={props.data.status ?? "failed"} />
			</Show>
			<Show when={props.progress?.active}>
				<div class="absolute inset-x-0 bottom-0 z-20">
					<ProgressBar
						value={props.progress?.value ?? 0}
						variant="primary-subtle"
						size="md"
						square
					/>
				</div>
			</Show>
		</div>
	);
};

type PreviewQuickAction = {
	label: string;
	icon: ActionIconName;
	hide?: boolean;
	disabled?: boolean;
	loading?: boolean;
	onClick: () => void;
};

const PreviewActionButton: Component<{
	action: PreviewQuickAction;
}> = (props) => {
	// ----------------------------------------
	// Render
	return (
		<Tooltip
			type="button"
			disabled={props.action.disabled}
			content={props.action.label}
			aria-label={props.action.label}
			aria-busy={props.action.loading ? "true" : undefined}
			class="pointer-events-auto relative inline-flex h-7 max-w-32 items-center gap-1.5 rounded-md border border-border bg-input px-2 text-xs font-medium text-subtitle shadow-raised transition-colors hover:bg-background-hover hover:text-title focus-ring disabled:cursor-not-allowed disabled:opacity-50"
			onClick={(event) => {
				event.preventDefault();
				event.stopPropagation();
				if (props.action.disabled) return;
				props.action.onClick();
			}}
		>
			<Show when={props.action.loading}>
				<span class="loading-overlay" aria-hidden="true" />
			</Show>
			<ActionIcon icon={props.action.icon} size={13} />
			<span class="truncate">{props.action.label}</span>
		</Tooltip>
	);
};
