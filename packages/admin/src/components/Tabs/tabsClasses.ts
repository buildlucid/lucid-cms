import classNames from "classnames";

/**
 * Segmented tabs sit in a track. Underline tabs align with the content below.
 * Set `--tabs-inset` to align full-bleed tabs with padded content. `--tabs-surface` sets the
 * scroll fade colour and defaults to the page background.
 */
export type TabsVariant = "segmented" | "underline";
/** Segmented tab sizes. `xs` matches 28px controls and `sm` matches 32px controls. */
export type TabsSize = "xs" | "sm" | "md";

const segmentedSizes = {
	xs: { root: "p-0.5", list: "gap-0.5", item: "h-5.5 px-2 text-xs" },
	sm: { root: "p-0.5", list: "gap-0.5", item: "h-6.5 px-2.5 text-xs" },
	md: { root: "p-1", list: "gap-1", item: "h-8 px-3 text-sm" },
} satisfies Record<TabsSize, Record<"root" | "list" | "item", string>>;

export const tabsRootClasses = (
	variant: TabsVariant,
	size: TabsSize,
	fill: boolean,
	custom?: string,
) =>
	classNames(
		"relative flex items-center",
		variant === "segmented"
			? [
					"rounded-md border border-border bg-card",
					segmentedSizes[size].root,
					fill ? "w-full" : "max-w-max",
				]
			: "border-b border-border",
		custom,
	);

//* tabs that don't fit scroll in one row rather than wrapping
export const tabsScrollerClasses = (variant: TabsVariant) =>
	classNames(
		"relative min-w-0 grow overflow-x-auto overscroll-x-contain scroll-smooth scrollbar-none motion-reduce:scroll-auto",
		{ "-mb-px": variant === "underline" },
	);

export const tabsListClasses = (
	variant: TabsVariant,
	size: TabsSize,
	stretch: boolean,
) =>
	classNames(
		"relative z-10 flex w-max min-w-full flex-row items-center",
		variant === "underline"
			? "gap-5 px-(--tabs-inset)"
			: segmentedSizes[size].list,
		{
			"[&>li]:grow": stretch,
		},
	);

export const tabsIndicatorClasses = (
	variant: TabsVariant,
	ready: boolean,
	hovered: boolean,
	visible: boolean,
) =>
	classNames(
		"pointer-events-none absolute top-0 left-0",
		variant === "segmented" ? "rounded-sm" : "rounded-full bg-primary",
		{
			"opacity-0": !visible,
			"transition-none": !ready,
			"transition-[transform,width,height,background-color] duration-200 ease-out will-change-transform":
				ready,
			"bg-background shadow-raised inset-ring inset-ring-border dark:bg-input dark:shadow-none dark:inset-ring-0":
				variant === "segmented" && !hovered,
			"bg-background/70 inset-ring inset-ring-border dark:bg-card-hover dark:inset-ring-0":
				variant === "segmented" && hovered,
		},
	);

export const tabsItemClasses = (
	variant: TabsVariant,
	size: TabsSize,
	stretch: boolean,
	active: boolean,
	invalid: boolean,
	custom?: string,
) =>
	classNames(
		"relative z-10 flex items-center gap-1.5 font-medium whitespace-nowrap focus-ring-inset transition-colors disabled:cursor-not-allowed disabled:opacity-50",
		variant === "underline"
			? "h-9 text-sm"
			: ["rounded-sm", segmentedSizes[size].item],
		{
			"w-full justify-center": stretch,
			"text-danger-low-foreground focus-visible:outline-danger!": invalid,
			"text-title": active && !invalid,
			"text-body hover:text-title": !active && !invalid,
		},
		custom,
	);
