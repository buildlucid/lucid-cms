import { Alert } from "@kobalte/core/alert";
import type { JSX } from "@solidjs/web";
import classNames from "classnames";
import { TbOutlineAlertTriangle } from "solid-icons/tb";
import { type Component, Show } from "solid-js";

interface ErrorMessageProps {
	message?: string;
	/** `basic` is plain text for forms; `inline` is a tinted callout, like a danger `Alert`. */
	theme: "basic" | "inline";
	/** Shows the warning icon on the inline theme. Defaults to true. */
	icon?: boolean;
	/** Shown at the end of the inline theme, eg. a retry button. */
	action?: JSX.Element;
	classes?: string;
}

const ErrorMessage: Component<ErrorMessageProps> = (props) => {
	// ----------------------------------------
	// Render
	return (
		<Show when={props.message}>
			<Alert
				class={classNames(
					"",
					{
						"inline-flex min-h-9 items-center gap-3 rounded-md border border-danger-low-border bg-danger-low px-3 py-2":
							props.theme === "inline",
					},
					props.classes,
				)}
			>
				<div class="flex min-w-0 flex-1 items-start gap-2">
					<Show when={props.theme === "inline" && props.icon !== false}>
						<span class="flex h-[1lh] shrink-0 items-center text-sm leading-relaxed">
							<TbOutlineAlertTriangle
								size={14}
								class="text-danger-low-foreground"
							/>
						</span>
					</Show>
					<p
						class={classNames("min-w-0 flex-1 text-sm", {
							"text-danger-hover": props.theme === "basic", // on basic color
							"text-danger-low-foreground": props.theme === "inline",
						})}
					>
						{props.message}
					</p>
				</div>
				<Show when={props.theme === "inline" && props.action}>
					<div class="-my-1.5 shrink-0">{props.action}</div>
				</Show>
			</Alert>
		</Show>
	);
};

export default ErrorMessage;
