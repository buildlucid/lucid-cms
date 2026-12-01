import type { JSX } from "@solidjs/web";
import { TbOutlineLink } from "solid-icons/tb";
import { type Component, Show } from "solid-js";
import { webSiteName } from "@/utils/agent-tools";

/** Allows only HTTP and HTTPS link targets. */
const isWebLink = (url: string) => /^https?:\/\//i.test(url);

/** Opens a compact webpage reference in a new tab without fetching a remote favicon. */
const WebSourceRow: Component<{
	url: string;
	title?: string;
	meta?: JSX.Element;
}> = (props) => {
	// ----------------------------------------
	// Render
	return (
		<a
			href={isWebLink(props.url) ? props.url : undefined}
			target="_blank"
			rel="noopener noreferrer"
			title={props.url}
			class="-mx-1.5 flex min-w-0 items-center gap-2.5 rounded-md p-1.5 transition-colors hover:bg-card-hover focus-ring"
		>
			<span
				aria-hidden="true"
				class="flex h-9 w-7 shrink-0 items-center justify-center rounded-sm border border-border bg-input text-muted"
			>
				<TbOutlineLink size={10} />
			</span>
			<span class="flex min-w-0 grow flex-col">
				<span class="truncate text-xs text-title">
					{props.title || webSiteName(props.url)}
				</span>
				<span class="truncate text-2xs leading-4 text-muted">
					{webSiteName(props.url)}
					<Show when={props.meta}>{(meta) => <> · {meta()}</>}</Show>
				</span>
			</span>
		</a>
	);
};

export default WebSourceRow;
