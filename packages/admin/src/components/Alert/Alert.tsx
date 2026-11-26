import classnames from "classnames";
import type { IconTypes } from "solid-icons";
import {
	TbOutlineAlertCircle,
	TbOutlineAlertTriangle,
	TbOutlineCircleCheck,
	TbOutlineInfoCircle,
} from "solid-icons/tb";
import type { Component, JSXElement } from "solid-js";
import { Dynamic } from "solid-js/web";

export type AlertVariant = "info" | "success" | "warning" | "danger";

/**
 * `block` is a tinted callout, `bar` spans the full width in the solid colour,
 * and `floating` is a callout that sits over the content, such as at the foot
 * of a column.
 */
export type AlertAppearance = "block" | "bar" | "floating";

export interface AlertProps {
	/** @default "info" */
	variant?: AlertVariant;
	/** @default "block" */
	appearance?: AlertAppearance;
	class?: string;
	children: JSXElement;
}

/**
 * A message with an icon, for information, success, warnings or errors.
 *
 * @example
 * ```tsx
 * import { Alert } from "@lucidcms/admin/components";
 * import { useTranslation } from "@lucidcms/admin/hooks";
 *
 * const { t } = useTranslation();
 *
 * return <Alert variant="warning">{t("sitemap.out.of.date")}</Alert>;
 * ```
 */
const icons: Record<AlertVariant, IconTypes> = {
	info: TbOutlineInfoCircle,
	success: TbOutlineCircleCheck,
	warning: TbOutlineAlertTriangle,
	danger: TbOutlineAlertCircle,
};

const Alert: Component<AlertProps> = (props) => {
	// ----------------------------------------
	// Functions
	const variant = () => props.variant ?? "info";
	const appearance = () => props.appearance ?? "block";
	const filled = () => appearance() === "bar";

	// ----------------------------------------
	// Render
	return (
		<div
			data-alert
			class={classnames(
				"flex items-start gap-2.5 text-sm",
				{
					"w-full rounded-md border px-3 py-2.5": appearance() === "block",
					"w-full border-b border-border px-4 py-4 md:px-6":
						appearance() === "bar",
					"max-w-xl rounded-xl border px-3.5 py-2.5 shadow-floating":
						appearance() === "floating",
					"border-info-low-border bg-info-low":
						!filled() && variant() === "info",
					"border-success-low-border bg-success-low":
						!filled() && variant() === "success",
					"border-warning-low-border bg-warning-low":
						!filled() && variant() === "warning",
					"border-danger-low-border bg-danger-low":
						!filled() && variant() === "danger",
					"bg-info text-info-foreground": filled() && variant() === "info",
					"bg-success text-success-foreground":
						filled() && variant() === "success",
					"bg-warning text-warning-foreground":
						filled() && variant() === "warning",
					"bg-danger text-danger-foreground":
						filled() && variant() === "danger",
				},
				props.class,
			)}
		>
			{/* the icon sits on the first line, so it stays centred on one-line messages */}
			<span
				class={classnames("flex h-[1lh] shrink-0 items-center", {
					"text-info-low-foreground": !filled() && variant() === "info",
					"text-success-low-foreground": !filled() && variant() === "success",
					"text-warning-low-foreground": !filled() && variant() === "warning",
					"text-danger-low-foreground": !filled() && variant() === "danger",
				})}
			>
				<Dynamic component={icons[variant()]} size={14} aria-hidden="true" />
			</span>
			<div
				class={classnames("min-w-0 flex-1", {
					"text-subtitle": !filled(),
					"text-current": filled(),
				})}
			>
				{props.children}
			</div>
		</div>
	);
};

export default Alert;
