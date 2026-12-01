import type { JSX } from "@solidjs/web";
import type { ErrorResult, FieldError } from "@types";
import classnames from "classnames";
import { TbOutlineEye, TbOutlineEyeOff } from "solid-icons/tb";
import { type Component, createMemo, createSignal, omit, Show } from "solid-js";
import Field from "@/components/Field/Field";
import { FormTooltip } from "@/components/FormTooltip/FormTooltip";

export type InputType =
	| "text"
	| "color"
	| "email"
	| "password"
	| "number"
	| "url"
	| "tel"
	| "search"
	| "date"
	| "datetime-local"
	| "time";

export interface InputProps extends Omit<
	JSX.InputHTMLAttributes<HTMLInputElement>,
	"id" | "name" | "type" | "value" | "onChange" | "onInput" | "class"
> {
	id: string;
	name: string;
	type: InputType;
	value: string;
	onChange: (_value: string) => void;
	label?: string;
	description?: string;
	/** Help text shown in a tooltip beside the input. */
	tooltip?: string;
	errors?: ErrorResult | FieldError;
	labelStart?: JSX.Element;
	labelEnd?: JSX.Element;
	/** Applied to the field. Target `[data-input-control]` for the input. */
	class?: string;
	required?: boolean;
	disabled?: boolean;
}

/**
 * A text input with a label, description and validation errors. Other input
 * attributes are passed to the `<input>`.
 *
 * @example
 * ```tsx
 * import { Input } from "@lucidcms/admin/components";
 * import { useTranslation } from "@lucidcms/admin/hooks";
 *
 * const { t } = useTranslation();
 *
 * return (
 * 	<Input
 * 		id="email"
 * 		name="email"
 * 		type="email"
 * 		label={t("common.email")}
 * 		value={email()}
 * 		onChange={setEmail}
 * 		required
 * 	/>
 * );
 * ```
 */
const Input: Component<InputProps> = (props) => {
	// ----------------------------------------
	// State & Hooks
	const rest = omit(
		props,
		"id",
		"name",
		"type",
		"value",
		"onChange",
		"label",
		"description",
		"tooltip",
		"errors",
		"labelStart",
		"labelEnd",
		"class",
	);
	const [passwordVisible, setPasswordVisible] = createSignal(false);

	// ----------------------------------------
	// Memos
	const inputType = createMemo(() => {
		if (props.type === "password" && passwordVisible()) return "text";
		return props.type;
	});

	// ----------------------------------------
	// Render
	return (
		<Field.Root
			id={props.id}
			required={props.required}
			disabled={props.disabled}
			errors={props.errors}
			class={props.class}
		>
			<Show when={props.label !== undefined || props.labelEnd !== undefined}>
				<Field.Label start={props.labelStart} end={props.labelEnd}>
					{props.label}
				</Field.Label>
			</Show>
			<div class="relative">
				<input
					{...rest}
					data-input-control
					id={props.id}
					name={props.name}
					type={inputType()}
					value={props.value}
					class={classnames(
						"w-full focus-field px-2.5 text-sm placeholder:text-muted text-subtitle disabled:cursor-not-allowed disabled:opacity-50 bg-input border border-border h-9 rounded-md transition-colors",
						{
							"pr-8": props.type === "password",
						},
					)}
					aria-describedby={
						props.description ? `${props.id}-description` : undefined
					}
					onInput={(event) => props.onChange(event.currentTarget.value)}
				/>
				<Show when={props.type === "password"}>
					<button
						type="button"
						class="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-sm text-muted hover:text-title transition-colors"
						onClick={() => setPasswordVisible(!passwordVisible())}
						tabindex={-1}
					>
						<Show
							when={passwordVisible()}
							fallback={<TbOutlineEye size={14} />}
						>
							<TbOutlineEyeOff size={14} />
						</Show>
					</button>
				</Show>
			</div>
			<FormTooltip copy={props.tooltip} theme="basic" />
			<Field.Error />
			<Show when={props.description}>
				{(description) => (
					<Field.Description>{description()}</Field.Description>
				)}
			</Show>
		</Field.Root>
	);
};

export default Input;
