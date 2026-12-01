import type { JSX } from "@solidjs/web";
import classnames from "classnames";
import { type Component, createMemo, omit, Show, untrack } from "solid-js";
import { getButtonClasses } from "@/components/Button/classes";
import Tooltip from "@/components/Tooltip/Tooltip";
import {
	checkPermission,
	type PermissionRequirement,
	showNoPermissionToast,
} from "@/utils/permission-requirement";

export type ButtonVariant =
	| "primary"
	| "secondary"
	| "outline"
	| "danger"
	| "danger-outline"
	| "ghost"
	| "danger-ghost"
	| "toolbar";

export type ButtonSize = "xs" | "sm" | "md" | "lg";

export type ButtonShape = "standard" | "square" | "circle";

export interface ButtonProps extends Omit<
	JSX.ButtonHTMLAttributes<HTMLButtonElement>,
	"type"
> {
	/** @default "button" */
	type?: "button" | "submit" | "reset";
	/** @default "primary" */
	variant?: ButtonVariant;
	/** @default "md" */
	size?: ButtonSize;
	/** `square` and `circle` have equal width and height, for icon buttons. @default "standard" */
	shape?: ButtonShape;
	/** Pulses an overlay over the button and disables it. */
	loading?: boolean;
	/** A short hint shown on hover or keyboard focus. It also names a button that only holds an icon. */
	tooltip?: string;
	/** A keyboard shortcut shown in the tooltip. */
	shortcut?: string;
	/**
	 * Permission keys the user needs, or a boolean when access is checked
	 * elsewhere. Without permission, clicking shows a toast instead.
	 */
	permission?: PermissionRequirement;
	children: JSX.Element;
}

/**
 * A button, with optional loading and permission states.
 *
 * @example
 * ```tsx
 * import { Button } from "@lucidcms/admin/components";
 * import { Permissions, useTranslation } from "@lucidcms/admin/hooks";
 *
 * const { t } = useTranslation();
 *
 * return (
 * 	<Button
 * 		loading={save.isPending}
 * 		permission={Permissions.MediaUpdate}
 * 		onClick={() => save.mutate()}
 * 	>
 * 		{t("common.save")}
 * 	</Button>
 * );
 * ```
 */
const Button: Component<ButtonProps> = (props) => {
	// ----------------------------------------
	// State & Hooks
	//* defaults are applied where each prop is read, as callers may forward an explicit undefined
	const rest = omit(
		props,
		"type",
		"variant",
		"size",
		"shape",
		"loading",
		"tooltip",
		"shortcut",
		"permission",
		"class",
		"children",
		"onClick",
		"disabled",
	);

	// ----------------------------------------
	// Memos
	const access = createMemo(() => checkPermission(props.permission));
	const classes = createMemo(() =>
		getButtonClasses({
			variant: props.variant ?? "primary",
			size: props.size ?? "md",
			shape: props.shape ?? "standard",
			permitted: access().permitted,
			loading: props.loading,
		}),
	);

	// ----------------------------------------
	// Functions
	const buttonOnClick: JSX.EventHandler<HTMLButtonElement, MouseEvent> = (
		e,
	) => {
		if (!access().permitted) {
			showNoPermissionToast(access().missing);
			e.preventDefault();
			e.stopPropagation();
			return;
		}

		if (typeof props.onClick === "function") props.onClick(e);
		else if (props.onClick) props.onClick[0](props.onClick[1], e);
	};

	// ----------------------------------------
	// Render
	const content = () => (
		<>
			<Show when={props.loading}>
				<span class="loading-overlay" aria-hidden="true" />
			</Show>
			{props.children}
		</>
	);

	//* a button either has a tooltip or it doesn't, so this is decided once
	if (untrack(() => props.tooltip) !== undefined) {
		return (
			<Tooltip
				{...rest}
				type={props.type ?? "button"}
				content={props.tooltip}
				shortcut={props.shortcut}
				data-button
				class={classnames(classes(), props.class, {
					"pointer-events-none": props.loading,
				})}
				onClick={buttonOnClick}
				disabled={props.disabled || props.loading}
				aria-busy={props.loading ? "true" : undefined}
			>
				{content()}
			</Tooltip>
		);
	}

	return (
		<button
			{...rest}
			// oxlint-disable-next-line react/button-has-type -- type defaults to "button"
			type={props.type ?? "button"}
			data-button
			class={classnames(classes(), props.class, {
				"pointer-events-none": props.loading,
			})}
			onClick={buttonOnClick}
			disabled={props.disabled || props.loading}
			aria-busy={props.loading ? "true" : undefined}
		>
			{content()}
		</button>
	);
};

export default Button;
