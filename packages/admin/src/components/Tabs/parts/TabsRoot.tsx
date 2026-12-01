import type { JSX } from "@solidjs/web";
import {
	createEffect,
	createMemo,
	createSignal,
	For,
	onCleanup,
	onSettled,
	Show,
} from "solid-js";
import Tooltip from "@/components/Tooltip/Tooltip";
import {
	tabsIndicatorClasses,
	tabsItemClasses,
	tabsListClasses,
	tabsRootClasses,
	tabsScrollerClasses,
	type TabsSize,
	type TabsVariant,
} from "../tabsClasses";
import { TabsScrollButton } from "./TabsScrollButton";

//* the scroll buttons' fade, which a tab scrolled into view keeps clear of
const SCROLL_FADE_WIDTH = 48;
/** The thickness of the line under the current tab of an underline row. */
const UNDERLINE_HEIGHT = 2;

export interface TabsItem<TValue extends string = string> {
	value: TValue;
	label: JSX.Element;
	/** Shown before the label. */
	icon?: JSX.Element;
	/** Renders the tab as a link. */
	href?: string;
	id?: string;
	onClick?: () => void;
	/** @default true */
	show?: boolean;
	disabled?: boolean;
	/** Uses the danger style. */
	invalid?: boolean;
	class?: string;
}

/** An icon-only tab with a label for its tooltip and accessible name. */
export type TabsIconItem<TValue extends string = string> = TabsItem<TValue> & {
	label: string;
	icon: JSX.Element;
};

interface TabsRootBaseProps<TValue extends string> {
	/** Defaults to the first tab. `null` selects none. */
	value?: TValue | null;
	onChange?: (_value: NoInfer<TValue>) => void;
	/** Names the tabs for screen readers. */
	label?: string;
	/**
	 * `underline` suits tabs that section the content below them, as its labels line up with that
	 * content. It always fills its row.
	 * @default "segmented"
	 */
	variant?: TabsVariant;
	/**
	 * Segmented tabs only. `xs` suits toolbars and `sm` page headers.
	 * @default "md"
	 */
	size?: TabsSize;
	fullWidth?: boolean;
	/** Makes each tab the same width. Implies `fullWidth`. */
	stretch?: boolean;
	class?: string;
}

/** Infers tab values for `onChange` from `items` and `value`. */
export type TabsRootProps<TValue extends string = string> =
	TabsRootBaseProps<TValue> &
		(
			| { items: TabsItem<TValue>[]; iconOnly?: false }
			| {
					items: TabsIconItem<TValue>[];
					/** Shows icons with tooltips. */
					iconOnly: true;
			  }
		);

/** Tabs for switching between views. Arrow keys move between them. */
export const TabsRoot = <TValue extends string>(
	props: TabsRootProps<TValue>,
): JSX.Element => {
	// ----------------------------------------
	// State
	const [indicatorStyle, setIndicatorStyle] = createSignal({
		height: 0,
		width: 0,
		x: 0,
		y: 0,
	});
	const [hoveredKey, setHoveredKey] = createSignal<TValue>();
	const [isReady, setIsReady] = createSignal(false);
	const [canScrollStart, setCanScrollStart] = createSignal(false);
	const [canScrollEnd, setCanScrollEnd] = createSignal(false);

	let containerRef!: HTMLDivElement;
	let scrollerRef!: HTMLDivElement;
	const itemRefs = new Map<TValue, HTMLElement>();
	let indicatorFrame: number | undefined;
	let indicatorRetryTimeouts: ReturnType<typeof setTimeout>[] = [];
	let resizeObserver: ResizeObserver | undefined;

	// ----------------------------------------
	// Memos
	const variant = createMemo(() => props.variant ?? "segmented");
	const size = createMemo(() => props.size ?? "md");
	const underline = createMemo(() => variant() === "underline");
	const stretch = createMemo(() => props.stretch === true);
	const fill = createMemo(() => props.fullWidth === true || stretch());
	const items = createMemo(() => {
		const all: TabsItem<TValue>[] = props.items;
		return all.filter((item) => item.show !== false);
	});
	//* links navigate rather than show a panel, so they skip the tab roles
	const isNavigation = createMemo(() => items().some((item) => item.href));
	const activeKey = createMemo(() => {
		const requestedKey = props.value;
		if (requestedKey === null) return undefined;
		if (requestedKey && items().some((item) => item.value === requestedKey)) {
			return requestedKey;
		}
		return items()[0]?.value;
	});
	//* Without a selection, Tab reaches the first enabled tab.
	const focusKey = createMemo(
		() => activeKey() ?? items().find((item) => !item.disabled)?.value,
	);
	//* the thumb follows the pointer, while an underline stays on the current tab
	const targetKey = createMemo(() =>
		underline() ? activeKey() : (hoveredKey() ?? activeKey()),
	);

	const itemSignature = createMemo(() =>
		items()
			.map((item) => item.value)
			.join("|"),
	);

	// ----------------------------------------
	// Indicator
	const clearScheduledIndicatorUpdates = () => {
		if (indicatorFrame !== undefined) {
			cancelAnimationFrame(indicatorFrame);
			indicatorFrame = undefined;
		}
		for (const timeout of indicatorRetryTimeouts) clearTimeout(timeout);
		indicatorRetryTimeouts = [];
	};
	//* the indicator scrolls with the tabs, so it's placed within the scrolled content
	const updateIndicator = (key = targetKey()) => {
		if (!key || !scrollerRef) return false;
		const item = itemRefs.get(key);
		if (!item) return false;

		const scrollerRect = scrollerRef.getBoundingClientRect();
		const itemRect = item.getBoundingClientRect();
		if (scrollerRect.width === 0 || itemRect.width === 0) return false;

		const height = underline() ? UNDERLINE_HEIGHT : itemRect.height;
		setIndicatorStyle({
			height,
			width: itemRect.width,
			x: itemRect.left - scrollerRect.left + scrollerRef.scrollLeft,
			y: itemRect.bottom - scrollerRect.top - height,
		});
		return true;
	};
	//* scrollLeft runs negative right to left, so the distance scrolled is its size
	const updateScrollEdges = () => {
		const scrolled = Math.abs(scrollerRef.scrollLeft);
		setCanScrollStart(scrolled > 1);
		setCanScrollEnd(
			scrolled + scrollerRef.clientWidth < scrollerRef.scrollWidth - 1,
		);
	};
	const scheduleIndicatorUpdate = (key = targetKey()) => {
		if (indicatorFrame !== undefined) cancelAnimationFrame(indicatorFrame);
		indicatorFrame = requestAnimationFrame(() => {
			indicatorFrame = undefined;
			updateIndicator(key);
			updateScrollEdges();
		});
	};
	//* measure again after fonts and late layout shift the tabs
	const scheduleIndicatorRetries = () => {
		clearScheduledIndicatorUpdates();
		scheduleIndicatorUpdate();
		for (const delay of [50, 150, 300]) {
			indicatorRetryTimeouts.push(
				setTimeout(() => scheduleIndicatorUpdate(), delay),
			);
		}
	};
	const setItemRef = (key: TValue, element: HTMLElement) => {
		const previousElement = itemRefs.get(key);
		if (previousElement && previousElement !== element) {
			resizeObserver?.unobserve(previousElement);
		}
		itemRefs.set(key, element);
		resizeObserver?.observe(element);
	};

	// ----------------------------------------
	// Functions
	//* brings a tab out from under the fades, jumping rather than gliding on first paint
	const scrollToItem = (key: TValue | undefined, instant = false) => {
		const item = key ? itemRefs.get(key) : undefined;
		if (!item || scrollerRef.scrollWidth <= scrollerRef.clientWidth) return;

		const scrollerRect = scrollerRef.getBoundingClientRect();
		const itemRect = item.getBoundingClientRect();
		const before = itemRect.left - (scrollerRect.left + SCROLL_FADE_WIDTH);
		const after = itemRect.right - (scrollerRect.right - SCROLL_FADE_WIDTH);
		const left = before < 0 ? before : Math.max(after, 0);

		//* An absolute target replaces an in-progress scroll, even with zero offset.
		scrollerRef.scrollTo({
			left: scrollerRef.scrollLeft + left,
			behavior: instant ? "instant" : undefined,
		});
	};
	const isRtl = () => getComputedStyle(scrollerRef).direction === "rtl";
	const scrollPage = (edge: "start" | "end") => {
		const towardsStart = edge === "start";
		const distance = scrollerRef.clientWidth * 0.75;
		scrollerRef.scrollBy({
			left: towardsStart !== isRtl() ? -distance : distance,
		});
	};
	const handleEnter = (key: TValue) => {
		if (underline()) return;
		//* Wrap the value to satisfy Solid's generic setter overload.
		setHoveredKey(() => key);
		scheduleIndicatorUpdate(key);
	};
	const handleLeave = () => {
		if (underline()) return;
		setHoveredKey(undefined);
		scheduleIndicatorUpdate(activeKey());
	};
	//* arrow keys select the next tab, wrapping round, as tabs do
	const moveFocus = (event: KeyboardEvent, value: TValue) => {
		const enabled = items().filter((item) => !item.disabled);
		const index = enabled.findIndex((item) => item.value === value);
		const count = enabled.length;
		if (index === -1) return;

		const forward = isRtl() ? "ArrowLeft" : "ArrowRight";
		const backward = isRtl() ? "ArrowRight" : "ArrowLeft";
		const next = {
			[forward]: (index + 1) % count,
			[backward]: (index - 1 + count) % count,
			Home: 0,
			End: count - 1,
		}[event.key];
		const item = next === undefined ? undefined : enabled[next];
		if (!item) return;

		event.preventDefault();
		handleSelect(item);
		//* Keep focus from interrupting the tab's scroll.
		itemRefs.get(item.value)?.focus({ preventScroll: true });
	};
	const handleSelect = (item: TabsItem<TValue>) => {
		if (item.disabled) return;
		props.onChange?.(item.value);
		item.onClick?.();
	};

	// ----------------------------------------
	// Effects
	onSettled(() => {
		scheduleIndicatorRetries();
		requestAnimationFrame(() => scrollToItem(activeKey(), true));
		if (typeof ResizeObserver !== "undefined") {
			resizeObserver = new ResizeObserver(() => scheduleIndicatorUpdate());
			resizeObserver.observe(containerRef);
			for (const item of itemRefs.values()) resizeObserver.observe(item);
		}
		requestAnimationFrame(() => {
			requestAnimationFrame(() => setIsReady(true));
		});
		return () => resizeObserver?.disconnect();
	});
	onCleanup(clearScheduledIndicatorUpdates);
	createEffect(
		() => {
			itemSignature();
			return activeKey();
		},
		(key) => {
			scheduleIndicatorRetries();
			scrollToItem(key);
		},
		{ defer: true },
	);

	// ----------------------------------------
	// Render
	return (
		<div
			ref={containerRef}
			data-tabs
			data-tabs-variant={variant()}
			class={tabsRootClasses(variant(), size(), fill(), props.class)}
		>
			<div
				ref={scrollerRef}
				data-tabs-scroller
				class={tabsScrollerClasses(variant())}
				onScroll={updateScrollEdges}
			>
				<span
					data-tabs-indicator
					class={tabsIndicatorClasses(
						variant(),
						isReady(),
						hoveredKey() !== undefined,
						targetKey() !== undefined,
					)}
					style={{
						height: `${indicatorStyle().height}px`,
						transform: `translate3d(${indicatorStyle().x}px, ${indicatorStyle().y}px, 0)`,
						width: `${indicatorStyle().width}px`,
					}}
					aria-hidden="true"
				/>
				<ul
					data-tabs-list
					class={tabsListClasses(variant(), size(), stretch())}
					onMouseLeave={handleLeave}
					role={isNavigation() ? undefined : "tablist"}
					aria-label={props.label}
				>
					<For each={items()}>
						{(item) => {
							const itemClass = () =>
								tabsItemClasses(
									variant(),
									size(),
									stretch(),
									targetKey() === item.value,
									item.invalid === true,
									item.class,
								);
							const content = () => (
								<>
									{item.icon}
									<Show when={props.iconOnly} fallback={item.label}>
										<span class="sr-only">{item.label}</span>
									</Show>
								</>
							);
							const tabProps = {
								ref: (element: HTMLElement) => setItemRef(item.value, element),
								get id() {
									return item.id;
								},
								"data-tabs-item": "",
								get class() {
									return itemClass();
								},
								get disabled() {
									return item.disabled;
								},
								onClick: () => handleSelect(item),
								onMouseEnter: () => handleEnter(item.value),
								onFocus: () => {
									handleEnter(item.value);
									scrollToItem(item.value);
								},
								onBlur: handleLeave,
								onKeyDown: (event: KeyboardEvent) =>
									moveFocus(event, item.value),
								role: "tab",
								get "aria-selected"() {
									return activeKey() === item.value ? "true" : "false";
								},
								get tabindex() {
									return focusKey() === item.value ? 0 : -1;
								},
							} satisfies JSX.ButtonHTMLAttributes<HTMLButtonElement>;

							return (
								<li role={isNavigation() ? undefined : "presentation"}>
									<Show
										when={item.href}
										fallback={
											props.iconOnly ? (
												<Tooltip
													content={
														typeof item.label === "string"
															? item.label
															: undefined
													}
													{...tabProps}
												>
													{content()}
												</Tooltip>
											) : (
												<button type="button" {...tabProps}>
													{content()}
												</button>
											)
										}
									>
										{(href) => (
											<a
												ref={(element) => setItemRef(item.value, element)}
												id={item.id}
												data-tabs-item
												class={itemClass()}
												href={href()}
												onClick={() => handleSelect(item)}
												onMouseEnter={() => handleEnter(item.value)}
												onFocus={() => {
													handleEnter(item.value);
													scrollToItem(item.value);
												}}
												onBlur={handleLeave}
												aria-current={
													activeKey() === item.value ? "page" : undefined
												}
											>
												{content()}
											</a>
										)}
									</Show>
								</li>
							);
						}}
					</For>
				</ul>
			</div>
			<Show when={canScrollStart()}>
				<TabsScrollButton
					edge="start"
					variant={variant()}
					size={size()}
					onClick={() => scrollPage("start")}
				/>
			</Show>
			<Show when={canScrollEnd()}>
				<TabsScrollButton
					edge="end"
					variant={variant()}
					size={size()}
					onClick={() => scrollPage("end")}
				/>
			</Show>
		</div>
	);
};
