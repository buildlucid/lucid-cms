import { Dynamic, type JSX } from "@solidjs/web";
import classNames from "classnames";
import {
	TbOutlineAlertCircle,
	TbOutlineAlertTriangle,
	TbOutlineCheck,
	TbOutlineClock,
	TbOutlineExternalLink,
} from "solid-icons/tb";
import { type Component, Show } from "solid-js";

type CheckTone = "success" | "warning" | "danger" | "pending";

const checkIcons: Record<CheckTone, Component<{ size?: number }>> = {
	success: TbOutlineCheck,
	warning: TbOutlineAlertTriangle,
	danger: TbOutlineAlertCircle,
	pending: TbOutlineClock,
};

export const RequestCheckRow: Component<{
	tone: CheckTone;
	title: string;
	description?: JSX.Element;
	href?: string;
	/** Shown under the description, such as a button that resolves the check. */
	action?: JSX.Element;
	/** Shown beside the check, such as a checkbox that marks it done. */
	control?: JSX.Element;
}> = (props) => {
	// ----------------------------------------
	// Render
	return (
		<li class="flex items-start gap-3 px-4 py-3">
			<span
				class={classNames(
					"flex size-6 shrink-0 items-center justify-center rounded-full border",
					{
						"border-success-low-border bg-success-low text-success-low-foreground":
							props.tone === "success",
						"border-warning-low-border bg-warning-low text-warning-low-foreground":
							props.tone === "warning",
						"border-danger-low-border bg-danger-low text-danger-low-foreground":
							props.tone === "danger",
						"border-border bg-background text-icon": props.tone === "pending",
					},
				)}
			>
				<Dynamic component={checkIcons[props.tone]} size={10} />
			</span>
			<div class="min-w-0 grow">
				<p class="text-sm font-medium text-subtitle">
					<Show when={props.href} fallback={props.title}>
						{(href) => (
							<a
								href={href()}
								class="inline-flex items-center gap-1.5 text-sm font-medium text-subtitle underline-offset-2 hover:underline"
							>
								{props.title}
								<Show when={!href().startsWith("#")}>
									<TbOutlineExternalLink size={10} class="shrink-0 text-icon" />
								</Show>
							</a>
						)}
					</Show>
				</p>
				<Show when={props.description}>
					<p class="mt-0.5 text-sm text-muted">{props.description}</p>
				</Show>
				<Show when={props.action}>
					<div class="mt-3 flex flex-wrap items-center gap-2">
						{props.action}
					</div>
				</Show>
			</div>
			<Show when={props.control}>
				<div class="flex shrink-0 items-center self-center">
					{props.control}
				</div>
			</Show>
		</li>
	);
};
