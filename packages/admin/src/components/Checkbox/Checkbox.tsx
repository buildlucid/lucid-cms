import { Checkbox as KobalteCheckbox } from "@kobalte/core/checkbox";
import { Tooltip } from "@kobalte/core/tooltip";
import type { JSX } from "@solidjs/web";
import type { ErrorResult, FieldError } from "@types";
import classnames from "classnames";
import { TbOutlineCheck, TbOutlineMinus } from "solid-icons/tb";
import { type Component, createSignal, omit, Show } from "solid-js";
import Field from "@/components/Field/Field";

/**
 * The button variants draw the checkbox as a box that lines up with buttons.
 */
export type CheckboxVariant =
	| "default"
	| "button"
	| "button-primary"
	| "button-secondary"
	| "button-danger";

export interface CheckboxProps extends JSX.AriaAttributes {
	id: string;
	name?: string;
	value: boolean;
	onChange: (_value: boolean) => void;
	/** Shows a dash instead of a tick, such as when only some of a group is selected. */
	indeterminate?: boolean;
	label?: string;
	/** @default "default" */
	variant?: CheckboxVariant;
	labelStart?: JSX.Element;
	description?: string;
	tooltip?: string;
	errors?: ErrorResult | FieldError;
	required?: boolean;
	disabled?: boolean;
	/** Applied to the field. Target `[data-checkbox-control]` for the box. */
	class?: string;
}

/**
 * A checkbox with a label, description and validation errors.
 *
 * @example
 * ```tsx
 * import { Checkbox } from "@lucidcms/admin/components";
 * import { useTranslation } from "@lucidcms/admin/hooks";
 *
 * const { t } = useTranslation();
 *
 * return (
 * 	<Checkbox
 * 		id="notify"
 * 		label={t("notify.on.publish")}
 * 		value={notify()}
 * 		onChange={setNotify}
 * 	/>
 * );
 * ```
 */
const Checkbox: Component<CheckboxProps> = (props) => {
	// ----------------------------------------
	// State & Hooks
	const ariaProps = omit(
		props,
		"id",
		"name",
		"value",
		"onChange",
		"indeterminate",
		"label",
		"variant",
		"labelStart",
		"description",
		"tooltip",
		"errors",
		"required",
		"disabled",
		"class",
		//* passed on below, as the input only takes strings for these
		"aria-label",
		"aria-labelledby",
		"aria-describedby",
	);
	const [focused, setFocused] = createSignal(false);
	const [tooltipOpen, setTooltipOpen] = createSignal(false);

	// ----------------------------------------
	// Derived State
	const boxed = () =>
		props.variant !== undefined && props.variant !== "default";
	const coloured = () => boxed() && props.variant !== "button";
	const filled = () => coloured() && props.value;

	// ----------------------------------------
	// Render
	const root = () => (
		<KobalteCheckbox
			data-checkbox
			class={classnames("group flex items-center gap-2.5", {
				"relative min-h-9 max-w-full cursor-pointer rounded-md border px-3 py-1.5 text-sm transition-colors":
					boxed(),
				"bg-input text-subtitle": boxed() && !filled(),
				"border-border":
					boxed() && !filled() && !focused() && props.errors === undefined,
				"border-danger-low-border bg-danger-low":
					boxed() && !filled() && props.errors !== undefined && !focused(),
				"border-primary": boxed() && focused(),
				"hover:border-body/25 hover:bg-card-hover": boxed() && !filled(),
				"border-primary bg-primary text-primary-foreground hover:bg-primary-hover":
					filled() && props.variant === "button-primary",
				"border-secondary bg-secondary text-secondary-foreground hover:bg-secondary-hover":
					filled() && props.variant === "button-secondary",
				"border-danger bg-danger text-danger-foreground hover:bg-danger-hover":
					filled() && props.variant === "button-danger",
				"cursor-not-allowed opacity-60": props.disabled,
			})}
			required={props.required}
			disabled={props.disabled}
			name={props.name}
			checked={props.value}
			indeterminate={props.indeterminate}
			onChange={props.onChange}
			id={props.id}
		>
			<KobalteCheckbox.Input
				{...ariaProps}
				aria-label={props["aria-label"] || undefined}
				aria-labelledby={props["aria-labelledby"] || undefined}
				aria-describedby={props["aria-describedby"] || undefined}
				onFocus={(event) => {
					setFocused(true);
					if (event.currentTarget.matches(":focus-visible")) {
						setTooltipOpen(true);
					}
				}}
				onBlur={() => {
					setFocused(false);
					setTooltipOpen(false);
				}}
			/>
			<KobalteCheckbox.Control
				data-checkbox-control
				onClick={(event) => event.stopPropagation()}
				class={classnames(
					"inline-flex size-4 min-w-4 items-center justify-center rounded-sm border transition-colors",
					{
						//* stretches the hit area over the whole box, so any part of it toggles
						"after:absolute after:inset-0 after:content-['']": boxed(),
						"cursor-pointer border-border bg-input text-secondary-foreground hover:border-secondary data-checked:border-secondary-hover data-checked:bg-secondary data-indeterminate:border-secondary-hover data-indeterminate:bg-secondary":
							!filled(),
						"border-primary": !filled() && focused(),
						"border-card bg-card text-body": filled(),
					},
				)}
			>
				<KobalteCheckbox.Indicator class="relative h-full w-full animate-check-in">
					<div class="absolute inset-0 flex justify-center items-center">
						<Show
							when={props.indeterminate}
							fallback={<TbOutlineCheck size={9} />}
						>
							<TbOutlineMinus size={9} />
						</Show>
					</div>
				</KobalteCheckbox.Indicator>
			</KobalteCheckbox.Control>
			<Show when={props.labelStart || props.label}>
				<KobalteCheckbox.Label
					data-checkbox-label
					class={classnames(
						"flex min-w-0 items-center gap-1 text-sm transition-colors",
						{
							truncate: boxed(),
							"ease-in-out text-body": !boxed(),
							"text-primary-hover": !boxed() && focused(),
						},
					)}
				>
					{props.labelStart}
					<Show when={props.label}>
						<span class="min-w-0 truncate">{props.label}</span>
					</Show>
				</KobalteCheckbox.Label>
			</Show>
			<Show when={props.tooltip}>
				<KobalteCheckbox.Description class="sr-only">
					{props.tooltip}
				</KobalteCheckbox.Description>
			</Show>
		</KobalteCheckbox>
	);

	return (
		<Field.Root
			id={props.id}
			required={props.required}
			disabled={props.disabled}
			errors={props.errors}
			class={props.class}
		>
			<div class="flex">
				<Show when={props.tooltip} fallback={root()}>
					{(tooltip) => (
						<Tooltip
							open={tooltipOpen()}
							onOpenChange={setTooltipOpen}
							openDelay={400}
							placement="top"
						>
							<Tooltip.Trigger as="div" class="flex min-w-0 max-w-full">
								{root()}
							</Tooltip.Trigger>
							<Tooltip.Portal>
								<Tooltip.Content class="floating-panel z-70 w-72 max-w-[calc(100vw-2rem)] px-3 py-2">
									<p class="text-sm text-body">{tooltip()}</p>
								</Tooltip.Content>
							</Tooltip.Portal>
						</Tooltip>
					)}
				</Show>
			</div>
			<Field.Error />
			<Show when={props.description}>
				{(description) => (
					<Field.Description>{description()}</Field.Description>
				)}
			</Show>
		</Field.Root>
	);
};

export default Checkbox;
