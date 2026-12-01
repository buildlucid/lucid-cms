import type { JSX } from "@solidjs/web";
import classnames from "classnames";
import { TbOutlineX } from "solid-icons/tb";
import {
	createEffect,
	createUniqueId,
	type ParentComponent,
	Show,
} from "solid-js";
import Tooltip from "@/components/Tooltip/Tooltip";
import T from "@/translations";

/** A closable sidebar card for chat details. */
const AgentSidebarCard: ParentComponent<{
	title: JSX.Element;
	/** A label above the title. */
	label?: string;
	onClose: () => void;
	/** Scrolls the card into view when it opens and whenever this changes, such as when another call is selected. */
	reveal?: string;
	class?: string;
}> = (props) => {
	// ----------------------------------------
	// State & Hooks
	const id = createUniqueId();
	let card: HTMLElement | undefined;

	// ----------------------------------------
	// Functions
	//* Wait for the slide-in so scrolling stays within the sidebar.
	const revealCard = async () => {
		await new Promise(requestAnimationFrame);
		if (!card) return;

		await Promise.allSettled(
			card.getAnimations().map((animation) => animation.finished),
		);

		card.scrollIntoView({
			block: "nearest",
			behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
				? "auto"
				: "smooth",
		});
	};

	// ----------------------------------------
	// Effects
	//* The details card can push this out of view.
	createEffect(
		() => props.reveal,
		(reveal) => {
			if (reveal !== undefined) void revealCard();
		},
	);

	// ----------------------------------------
	// Render
	return (
		<aside
			ref={card}
			aria-labelledby={id}
			class={classnames(
				"flex scroll-my-4 flex-col gap-5 rounded-xl border border-border bg-card p-4 animate-slide-from-right-in in-data-agent-details:animate-none md:p-5",
				props.class,
			)}
		>
			<div class="flex items-start justify-between gap-2">
				<div class="min-w-0">
					<Show when={props.label}>
						<p class="text-2xs text-muted">{props.label}</p>
					</Show>
					<h3 id={id} class="wrap-break-words text-sm font-medium text-title">
						{props.title}
					</h3>
				</div>
				<Tooltip
					type="button"
					class="-mt-0.5 -me-1 flex size-6 shrink-0 items-center justify-center rounded-md text-icon transition-colors hover:text-icon-hover focus-ring"
					aria-label={T()("common.close")}
					content={T()("common.close")}
					onClick={() => props.onClose()}
				>
					<TbOutlineX size={12} />
				</Tooltip>
			</div>
			{props.children}
		</aside>
	);
};

export default AgentSidebarCard;
