import type { MediaVideoSource } from "@types";
import type Hls from "hls.js";
import {
	type Component,
	createEffect,
	createMemo,
	createSignal,
	For,
	type JSX,
	on,
	onCleanup,
	Show,
	splitProps,
} from "solid-js";

const HLS_MIME_TYPE = "application/vnd.apple.mpegurl";

export interface VideoPlayerProps extends Omit<
	JSX.VideoHTMLAttributes<HTMLVideoElement>,
	"src" | "children"
> {
	/** The video's own URL, which plays when there are no progressive sources. */
	src: string;
	/** The video's playback sources, such as a provider's HLS playlist and MP4 fallbacks. */
	sources?: MediaVideoSource[];
}

/**
 * Lazy-loads hls.js for HLS sources. Falls back to native HLS or progressive playback.
 */
const VideoPlayer: Component<VideoPlayerProps> = (props) => {
	// ----------------------------------------
	// State & Hooks
	const [local, rest] = splitProps(props, ["src", "sources"]);
	const [streaming, setStreaming] = createSignal(false);
	let video: HTMLVideoElement | undefined;

	// ----------------------------------------
	// Memos
	const hlsSource = createMemo(() =>
		local.sources?.find((source) => source.kind === "hls"),
	);
	const progressiveSources = createMemo((): MediaVideoSource[] => {
		const files =
			local.sources?.filter((source) => source.kind === "progressive") ?? [];
		if (files.length > 0 || !local.src) return files;
		return [{ url: local.src, mimeType: "", kind: "progressive" }];
	});

	// ----------------------------------------
	// Effects
	createEffect(() => {
		const source = hlsSource();
		setStreaming(source !== undefined);
		if (!source || !video) return;

		const element = video;
		let player: Hls | undefined;
		let stopped = false;
		//* the element's own source wins over its children, so it's cleared before they play
		const clearStream = () => {
			player?.destroy();
			player = undefined;
			element.removeAttribute("src");
		};
		const fallBack = () => {
			element.removeEventListener("error", fallBack);
			clearStream();
			setStreaming(false);
			element.load();
		};
		const playNatively = () => {
			if (!element.canPlayType(HLS_MIME_TYPE)) return false;
			element.addEventListener("error", fallBack, { once: true });
			element.src = source.url;
			return true;
		};

		import("hls.js")
			.then(({ default: HlsPlayer }) => {
				if (stopped) return;
				if (HlsPlayer.isSupported()) {
					//* no worker, so no Content Security Policy needs `worker-src blob:`
					player = new HlsPlayer({ enableWorker: false });
					player.on(HlsPlayer.Events.ERROR, (_, data) => {
						if (data.fatal) fallBack();
					});
					player.loadSource(source.url);
					player.attachMedia(element);
					return;
				}
				if (!playNatively()) fallBack();
			})
			.catch(() => {
				if (!stopped && !playNatively()) fallBack();
			});

		onCleanup(() => {
			stopped = true;
			element.removeEventListener("error", fallBack);
			clearStream();
			element.load();
		});
	});
	//* the browser keeps the source it picked, so new progressive files need a reload
	createEffect(
		on(
			progressiveSources,
			() => {
				if (!streaming()) video?.load();
			},
			{ defer: true },
		),
	);

	// ----------------------------------------
	// Render
	return (
		// oxlint-disable-next-line jsx-a11y/media-has-caption -- media library videos may have no caption track
		<video ref={video} {...rest}>
			<Show when={!streaming()}>
				<For each={progressiveSources()}>
					{(source) => (
						<source src={source.url} type={source.mimeType || undefined} />
					)}
				</For>
			</Show>
		</video>
	);
};

export default VideoPlayer;
