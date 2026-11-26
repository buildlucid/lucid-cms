import classNames from "classnames";
import { TbOutlineChevronLeft, TbOutlineChevronRight } from "solid-icons/tb";
import { type Component, Show } from "solid-js";
import type { TabsVariant } from "../tabsClasses";

/**
 * Scrolls overflowing tabs. The edges fade into the track or `--tabs-surface`.
 * Arrow navigation keeps the scroll button out of the tab order.
 */
export const TabsScrollButton: Component<{
	edge: "start" | "end";
	variant: TabsVariant;
	onClick: () => void;
}> = (props) => {
	// ----------------------------------------
	// Render
	return (
		<div
			aria-hidden="true"
			class={classNames(
				"pointer-events-none absolute z-20 flex items-center from-45% to-transparent",
				props.edge === "start"
					? "justify-start bg-linear-to-r rtl:bg-linear-to-l"
					: "justify-end bg-linear-to-l rtl:bg-linear-to-r",
				props.variant === "segmented"
					? [
							"inset-y-1 w-12 from-card",
							props.edge === "start"
								? "inset-s-1 rounded-s-sm"
								: "inset-e-1 rounded-e-sm",
						]
					: [
							"inset-y-0 w-[calc(3rem_+_var(--tabs-inset,0px))] from-[var(--tabs-surface,var(--color-background))] px-[max(0px,calc(var(--tabs-inset,0px)_-_0.25rem))]",
							props.edge === "start" ? "inset-s-0" : "inset-e-0",
						],
			)}
		>
			<button
				type="button"
				tabIndex={-1}
				class="pointer-events-auto flex size-6 items-center justify-center rounded-sm text-muted transition-colors hover:bg-card-hover hover:text-title"
				onClick={() => props.onClick()}
			>
				<Show
					when={props.edge === "start"}
					fallback={<TbOutlineChevronRight size={14} class="rtl:rotate-180" />}
				>
					<TbOutlineChevronLeft size={14} class="rtl:rotate-180" />
				</Show>
			</button>
		</div>
	);
};
