import type { MediaStatus, MediaType, MediaVideoSource } from "@types";
import { TbOutlineFile } from "solid-icons/tb";
import {
	type Component,
	createEffect,
	createSignal,
	Match,
	Show,
	Switch,
} from "solid-js";
import AudioPill from "@/components/AudioPill/AudioPill";
import MediaStatusPreview from "@/components/MediaStatusPreview/MediaStatusPreview";
import VideoPlayer from "@/components/VideoPlayer/VideoPlayer";
import T from "@/translations";

const ReadonlyMediaPreview: Component<{
	media: {
		status: MediaStatus;
		type: MediaType;
		url: string;
		sources?: MediaVideoSource[];
	};
	alt: string;
}> = (props) => {
	// ------------------------------------
	// State
	const [renderNativeMedia, setRenderNativeMedia] = createSignal(false);

	// ------------------------------------
	// Effects
	createEffect(
		() => {
			props.media.type;
			props.media.url;
			return props.media.status;
		},
		(status) => {
			setRenderNativeMedia(false);
			if (status !== "ready") return;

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
		<div class="w-full border-border border h-80 rounded-md relative overflow-hidden">
			<Show
				when={props.media.status !== "ready"}
				fallback={
					<Switch
						fallback={
							<div class="w-full h-full relative z-10 bg-input flex flex-col justify-center items-center">
								<TbOutlineFile class="w-10 h-10 mx-auto text-muted" />
							</div>
						}
					>
						<Match when={props.media.type === "image"}>
							<div class="w-full h-full relative z-10 p-4 rectangle-background">
								<img
									src={props.media.url}
									alt={props.alt}
									class="w-full h-full object-contain z-10 relative"
									draggable="false"
									onDragStart={(e) => {
										e.preventDefault();
										e.stopPropagation();
									}}
								/>
							</div>
						</Match>
						<Match when={props.media.type === "video"}>
							<div class="w-full h-full relative z-10 bg-input rectangle-background">
								<Show when={renderNativeMedia()}>
									<VideoPlayer
										src={props.media.url}
										sources={props.media.sources}
										class="w-full h-full object-contain z-10 relative"
										controls
										preload="auto"
										draggable="false"
										onDragStart={(e) => {
											e.preventDefault();
											e.stopPropagation();
										}}
									/>
								</Show>
							</div>
						</Match>
						<Match when={props.media.type === "audio"}>
							<div class="w-full h-full relative z-10 bg-input flex justify-center items-center">
								<Show when={renderNativeMedia()}>
									<AudioPill
										src={props.media.url}
										label={props.alt || T()("common.untitled")}
										class="w-2/3 max-w-96"
									/>
								</Show>
							</div>
						</Match>
					</Switch>
				}
			>
				<MediaStatusPreview status={props.media.status} />
			</Show>
		</div>
	);
};

export default ReadonlyMediaPreview;
