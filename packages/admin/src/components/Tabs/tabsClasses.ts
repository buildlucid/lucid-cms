import classNames from "classnames";

/**
 * Segmented tabs sit in a track. Underline tabs align with the content below.
 * Set `--tabs-inset` to align full-bleed tabs with padded content. `--tabs-surface` sets the
 * scroll fade colour and defaults to the page background.
 */
export type TabsVariant = "segmented" | "underline";

export const tabsRootClasses = (
	variant: TabsVariant,
	fill: boolean,
	custom?: string,
) =>
	classNames(
		"relative flex items-center",
		variant === "segmented"
			? [
					"rounded-md border border-border bg-card p-1",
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

export const tabsListClasses = (variant: TabsVariant, stretch: boolean) =>
	classNames(
		"relative z-10 flex w-max min-w-full flex-row items-center",
		variant === "underline" ? "gap-5 px-(--tabs-inset)" : "gap-1",
		{
			"[&>li]:grow": stretch,
		},
	);

export const tabsIndicatorClasses = (
	variant: TabsVariant,
	ready: boolean,
	hovered: boolean,
) =>
	classNames(
		"pointer-events-none absolute top-0 left-0",
		variant === "segmented" ? "rounded-sm" : "rounded-full bg-primary",
		{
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
	stretch: boolean,
	active: boolean,
	invalid: boolean,
	custom?: string,
) =>
	classNames(
		"relative z-10 flex items-center gap-1.5 text-sm font-medium whitespace-nowrap focus-ring-inset transition-colors disabled:cursor-not-allowed disabled:opacity-50",
		variant === "underline" ? "h-9" : "h-8 rounded-sm px-3",
		{
			"w-full justify-center": stretch,
			"text-danger-low-foreground focus-visible:outline-danger!": invalid,
			"text-title": active && !invalid,
			"text-body hover:text-title": !active && !invalid,
		},
		custom,
	);
