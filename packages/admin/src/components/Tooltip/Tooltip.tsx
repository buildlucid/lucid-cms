import { Tooltip as KobalteTooltip } from "@kobalte/core/tooltip";
import type { JSX } from "@solidjs/web";
import { type Component, createEffect, omit, Show, untrack } from "solid-js";
import Kbd from "@/components/Kbd/Kbd";

export type TooltipPlacement = "top" | "bottom" | "left" | "right";

interface TooltipBaseProps {
	/** What the tooltip says. Nothing shows while it's empty. */
	content: string | undefined;
	/** A keyboard shortcut shown after the text. */
	shortcut?: string;
	/** @default "top" */
	placement?: TooltipPlacement;
}

export type TooltipButtonProps = TooltipBaseProps &
	Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, "type"> & {
		as?: "button";
		/** @default "button" */
		type?: "button" | "submit" | "reset";
	};

export type TooltipSpanProps = TooltipBaseProps &
	JSX.HTMLAttributes<HTMLSpanElement> & {
		as: "span";
	};

export type TooltipProps = TooltipButtonProps | TooltipSpanProps;

/**
 * An element with a short hint that shows on hover or keyboard focus. It
 * renders the element itself, a button by default, so it takes the element's
 * own props. A trigger with no text of its own, such as an icon button, is
 * named by the hint. A disabled button falls back to the browser's `title`,
 * so a hint that explains why it's disabled still shows.
 *
 * @example
 * ```tsx
 * import { Tooltip } from "@lucidcms/admin/components";
 * import { useTranslation } from "@lucidcms/admin/hooks";
 *
 * const { t } = useTranslation();
 *
 * return (
 * 	<Tooltip content={t("common.refresh")} shortcut="R" onClick={refresh}>
 * 		<RefreshIcon />
 * 	</Tooltip>
 * );
 * ```
 */
const Tooltip: Component<TooltipProps> = (props) => {
	// ----------------------------------------
	// State & Hooks
	const rest = omit(props, "as", "content", "shortcut", "placement", "ref");
	let trigger: HTMLElement | undefined;

	// ----------------------------------------
	// Functions
	const setTrigger = (element: HTMLElement) => {
		trigger = element;
		if (typeof props.ref === "function") {
			(props.ref as (element: HTMLElement) => void)(element);
		}
	};

	// ----------------------------------------
	// Effects
	//* a trigger with no text of its own, such as an icon button, takes the hint as its name
	createEffect(
		() => props.content,
		(content) => {
			if (!trigger || !content) return;
			if (trigger.hasAttribute("aria-label") && !trigger.dataset.tooltipNamed) {
				return;
			}
			if (trigger.textContent?.trim()) return;
			trigger.dataset.tooltipNamed = "";
			trigger.setAttribute("aria-label", content);
		},
	);

	// ----------------------------------------
	// Render
	const panel = () => (
		<KobalteTooltip.Portal>
			<KobalteTooltip.Content class="tooltip-panel">
				<span>{props.content}</span>
				<Show when={props.shortcut}>
					{(shortcut) => <Kbd variant="inverse">{shortcut()}</Kbd>}
				</Show>
			</KobalteTooltip.Content>
		</KobalteTooltip.Portal>
	);

	//* the element type is fixed for the tooltip's lifetime
	if (untrack(() => props.as) === "span") {
		const spanProps = rest as Omit<
			TooltipSpanProps,
			keyof TooltipBaseProps | "as" | "ref"
		>;

		return (
			<KobalteTooltip
				openDelay={400}
				closeDelay={0}
				gutter={6}
				placement={props.placement ?? "top"}
				disabled={!props.content}
			>
				<KobalteTooltip.Trigger as="span" {...spanProps} ref={setTrigger} />
				{panel()}
			</KobalteTooltip>
		);
	}

	const buttonProps = rest as Omit<
		TooltipButtonProps,
		keyof TooltipBaseProps | "as" | "ref"
	>;

	return (
		<KobalteTooltip
			openDelay={400}
			closeDelay={0}
			gutter={6}
			placement={props.placement ?? "top"}
			disabled={!props.content}
		>
			<KobalteTooltip.Trigger
				as="button"
				{...buttonProps}
				//* after the spread, as a forwarded `type={undefined}` would otherwise turn it into a submit button
				type={buttonProps.type ?? "button"}
				//* a disabled button gets no pointer events, so the browser's own hint stands in
				title={buttonProps.disabled ? props.content : undefined}
				ref={setTrigger}
			/>
			{panel()}
		</KobalteTooltip>
	);
};

export default Tooltip;
