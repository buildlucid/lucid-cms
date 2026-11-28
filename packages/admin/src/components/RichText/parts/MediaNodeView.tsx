import type { FieldError, MediaRef } from "@types";
import classNames from "classnames";
import {
	TbOutlineFile,
	TbOutlineFileText,
	TbOutlineFileZip,
} from "solid-icons/tb";
import {
	type Accessor,
	type Component,
	createMemo,
	Match,
	Show,
	Switch,
} from "solid-js";
import AudioPill from "@/components/AudioPill/AudioPill";
import Copy from "@/components/Copy/Copy";
import Pill from "@/components/Pill/Pill";
import VideoPlayer from "@/components/VideoPlayer/VideoPlayer";
import T from "@/translations";
import { resolveFieldErrorMessage } from "@/utils/error-helpers";
import helpers from "@/utils/helpers";
import { countFieldErrors } from "@/utils/structural-field-helpers";
import type { RichTextOptions } from "../types";
import NodeActions from "./NodeActions";

export interface MediaNodeViewProps {
	mediaId: unknown;
	reference?: NonNullable<MediaRef>;
	locale?: string;
	isEditable: () => boolean;
	getPos: () => number | undefined;
	setMediaId: (position: number, mediaId: number) => void;
	remove: () => void;
	selectMedia?: NonNullable<RichTextOptions["callbacks"]>["selectMedia"];
	errors: Accessor<FieldError[]>;
}

const MediaNodeView: Component<MediaNodeViewProps> = (props) => {
	// -------------------------------
	// Memos
	const available = () => Boolean(props.reference?.url);
	const errorCount = createMemo(() => countFieldErrors(props.errors()));
	const hasErrors = createMemo(() => errorCount() > 0);
	const errorMessage = createMemo(() => {
		const message = props.errors()[0]?.message;
		return message ? resolveFieldErrorMessage(message) : undefined;
	});
	const title = () => {
		const reference = props.reference;
		if (!reference) return "";

		return (
			helpers.getTranslation(reference.title, props.locale) ||
			(reference.type === "image"
				? helpers.getTranslation(reference.alt, props.locale)
				: "") ||
			helpers.formatFileNameTitle(reference.fileName) ||
			reference.key ||
			T()("editor.rich.text.media.fallback", { id: reference.id })
		);
	};
	const alt = () => {
		const reference = props.reference;
		if (!reference) return "";
		if (reference.type !== "image") return title();
		return helpers.getTranslation(reference.alt, props.locale) || title();
	};
	const dimensions = () => {
		const reference = props.reference;
		if (
			!reference ||
			(reference.type !== "image" && reference.type !== "video") ||
			!("width" in reference.meta) ||
			!reference.meta.width ||
			!reference.meta.height
		) {
			return null;
		}

		return `${reference.meta.width} × ${reference.meta.height}`;
	};
	const videoPoster = () => {
		const reference = props.reference;
		if (reference?.type !== "video") return undefined;
		return reference.poster?.url;
	};
	const videoSources = () => {
		const reference = props.reference;
		return reference?.type === "video" ? reference.sources : undefined;
	};

	// -------------------------------
	// Functions
	const selectMedia = (event: MouseEvent) => {
		event.preventDefault();
		event.stopPropagation();
		if (!props.isEditable() || typeof props.mediaId !== "number") return;

		const position = props.getPos();
		if (typeof position !== "number") return;

		props.selectMedia?.({
			currentId: props.mediaId,
			onSelect: (nextId) => props.setMediaId(position, nextId),
		});
	};

	// -------------------------------
	// Render
	return (
		<div
			contentEditable={false}
			class={classNames(
				"group relative my-3 flex w-full select-none items-center gap-3 rounded-xl border bg-card p-3 transition-[border-color,box-shadow,background-color] duration-150 hover:border-primary-low-border [.ProseMirror-focused_&.ProseMirror-selectednode]:border-primary [.ProseMirror-focused_&.ProseMirror-selectednode]:ring-2 [.ProseMirror-focused_&.ProseMirror-selectednode]:ring-primary-low-border",
				{
					"border-border": available() && !hasErrors(),
					"border-danger-low-border bg-linear-to-b from-danger-low to-card to-30%":
						!available() || hasErrors(),
				},
			)}
			data-lucid-rich-text-media=""
		>
			<Show
				when={available() && props.reference ? props.reference : undefined}
				fallback={
					<div class="min-w-0 grow overflow-hidden rounded-lg border border-border bg-input px-4 py-3">
						<p class="truncate text-sm font-medium text-title mb-0!">
							{T()("editor.rich.text.media.fallback", {
								id: typeof props.mediaId === "number" ? props.mediaId : "?",
							})}
						</p>
						<p class="mt-0.5 text-xs font-medium text-danger mb-0!">
							{errorMessage() ?? T()("editor.rich.text.media.unavailable")}
						</p>
					</div>
				}
			>
				{(reference) => (
					<div class="min-w-0 grow overflow-hidden rounded-xl border border-border">
						<div
							class={classNames(
								"relative isolate flex min-h-24 w-full items-center justify-center bg-card p-4",
								{
									"rectangle-background":
										reference().type === "image" ||
										reference().type === "video",
								},
							)}
						>
							<div
								class="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-wrap items-center gap-2 bg-linear-to-b from-black/45 via-black/20 to-transparent p-3 opacity-0 transition-opacity duration-200 group-hover:opacity-100"
								data-lucid-rich-text-media-metadata=""
							>
								<div class="flex flex-wrap items-center gap-1.5">
									<Show when={reference().isDeleted}>
										<Pill
											variant="danger"
											tooltip={T()("common.status.deleted.tooltip")}
										>
											{T()("common.status.deleted")}
										</Pill>
									</Show>
									<Show when={!reference().public}>
										<Pill
											variant="danger"
											tooltip={T()("media.visibility.private.tooltip")}
										>
											{T()("common.private")}
										</Pill>
									</Show>
									<Show when={reference().meta.fileSize}>
										<Pill variant="outline">
											{helpers.bytesToSize(reference().meta.fileSize)}
										</Pill>
									</Show>
									<Show when={dimensions()}>
										{(value) => <Pill variant="outline">{value()}</Pill>}
									</Show>
									<Show when={reference().meta.mimeType}>
										{(mimeType) => <Pill variant="outline">{mimeType()}</Pill>}
									</Show>
									<Show when={reference().meta.extension}>
										{(extension) => (
											<Pill variant="outline">{extension().toUpperCase()}</Pill>
										)}
									</Show>
								</div>
							</div>
							<div
								class="relative z-10 flex max-h-64 min-h-24 w-full items-center justify-center [&_img]:max-h-64 [&_img]:h-auto [&_img]:w-auto [&_img]:max-w-full [&_video]:max-h-64 [&_video]:h-auto [&_video]:w-auto [&_video]:max-w-full"
								data-lucid-rich-text-media-preview-content=""
							>
								<Switch
									fallback={
										<div class="relative z-10 flex flex-col items-center gap-2 text-subtitle">
											<TbOutlineFile size={40} class="text-icon opacity-40" />
											<span class="text-sm font-medium capitalize">
												{reference().type}
											</span>
										</div>
									}
								>
									<Match when={reference().type === "archive"}>
										<TbOutlineFileZip
											size={40}
											class="relative z-10 text-icon opacity-40"
										/>
									</Match>
									<Match when={reference().type === "document"}>
										<TbOutlineFileText
											size={40}
											class="relative z-10 text-icon opacity-40"
										/>
									</Match>
									<Match when={reference().type === "image"}>
										<img
											src={reference().url}
											alt={alt()}
											class="relative z-10 max-h-64 h-auto w-auto max-w-full object-contain"
											draggable={false}
										/>
									</Match>
									<Match when={reference().type === "audio"}>
										<AudioPill
											src={reference().url}
											label={alt()}
											class="relative z-10 m-5 w-[calc(100%-2.5rem)]"
										/>
									</Match>
									<Match when={reference().type === "video"}>
										<VideoPlayer
											src={reference().url}
											sources={videoSources()}
											poster={videoPoster()}
											controls
											class="relative z-10 max-h-64 h-auto w-auto max-w-full bg-black object-contain"
										/>
									</Match>
								</Switch>
							</div>
						</div>
						<div
							class="flex items-center justify-between gap-3 border-t border-border bg-input p-3"
							data-lucid-rich-text-media-info=""
						>
							<div class="flex min-w-0 items-start gap-2">
								<div class="min-w-0">
									<p class="line-clamp-1 text-sm font-medium text-subtitle mb-0!">
										{title()}
									</p>
									<div class="flex min-w-0 items-center gap-2 mt-1">
										<Copy.Button
											label={reference().key}
											value={reference().url}
											class="max-w-full text-xs text-muted"
										/>
									</div>
								</div>
							</div>
						</div>
						<Show when={errorMessage()}>
							{(message) => (
								<div class="flex items-center gap-3 border-danger-low-border border-t bg-danger-low px-3 py-2">
									<span class="min-w-0 grow text-left text-xs font-medium text-danger-low-foreground">
										{message()}
									</span>
								</div>
							)}
						</Show>
					</div>
				)}
			</Show>
			{props.isEditable() ? (
				<NodeActions
					editLabel={T()("editor.rich.text.media.edit")}
					removeLabel={T()("editor.rich.text.media.remove")}
					editDisabled={typeof props.mediaId !== "number"}
					showRemove
					onEdit={selectMedia}
					onRemove={props.remove}
				/>
			) : null}
		</div>
	);
};

export default MediaNodeView;
