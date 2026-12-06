import type { JSX } from "@solidjs/web";
import type { ErrorResult, FieldError } from "@types";
import classnames from "classnames";
import { TbOutlineEye, TbOutlineEyeOff } from "solid-icons/tb";
import {
	type Component,
	createMemo,
	createSignal,
	onSettled,
	Show,
} from "solid-js";
import { FieldFeedback } from "@/components/FieldFeedback/FieldFeedback";
import { FormLabel } from "@/components/FormLabel/FormLabel";
import { FormTooltip } from "@/components/FormTooltip/FormTooltip";

export const InsetLabelInput: Component<{
	id: string;
	value: string;
	onChange: (_value: string) => void;
	type: string;
	name: string;
	copy?: {
		label?: string;
		placeholder?: string;
		describedBy?: string;
		tooltip?: string;
	};
	onBlur?: () => void;
	/** Focuses the input on mount, which the `autofocus` attribute skips after page load. */
	autofocus?: boolean;
	onKeyUp?: (_e: KeyboardEvent) => void;
	autoComplete?: string;
	inputMode?: JSX.HTMLAttributes<HTMLInputElement>["inputmode"];
	required?: boolean;
	disabled?: boolean;
	errors?: ErrorResult | FieldError;
	localized?: boolean;
	altLocaleError?: boolean;
	fieldColumnIsMissing?: boolean;
}> = (props) => {
	// ----------------------------------------
	// State & Hooks
	const [inputFocus, setInputFocus] = createSignal(false);
	const [passwordVisible, setPasswordVisible] = createSignal(false);
	let input: HTMLInputElement | undefined;

	// ----------------------------------------
	// Memos
	const inputType = createMemo(() => {
		if (props.type === "password" && passwordVisible()) return "text";
		return props.type;
	});

	// ----------------------------------------
	// Effects
	onSettled(() => {
		if (props.autofocus) input?.focus();
	});

	// ----------------------------------------
	// Render
	return (
		<div class={"w-full"}>
			<div
				class={classnames(
					"flex flex-col transition-colors relative bg-input rounded-md border border-border",
					{
						"focus-field-active": inputFocus(),
						"border-danger": props.errors?.message !== undefined,
					},
				)}
			>
				<FormLabel
					id={props.id}
					label={props.copy?.label}
					description={props.copy?.describedBy}
					focused={inputFocus()}
					required={props.required}
					theme={"full"}
					altLocaleError={props.altLocaleError}
					localized={props.localized}
					fieldColumnIsMissing={props.fieldColumnIsMissing}
				/>
				<input
					ref={input}
					class={classnames(
						"focus:outline-hidden px-2 text-sm text-subtitle disabled:cursor-not-allowed disabled:opacity-50 bg-transparent pb-2 pt-1 rounded-b-md",
						{
							"pr-8": props.type === "password",
							"pt-2": props.copy?.label === undefined,
						},
					)}
					onKeyDown={(e) => {
						e.stopPropagation();
					}}
					id={props.id}
					name={props.name}
					type={inputType()}
					value={props.value}
					onInput={(e) => props.onChange(e.currentTarget.value)}
					placeholder={props.copy?.placeholder}
					aria-describedby={
						props.copy?.describedBy ? `${props.id}-description` : undefined
					}
					autocomplete={props.autoComplete}
					inputmode={props.inputMode}
					required={props.required}
					disabled={props.disabled}
					onFocus={() => setInputFocus(true)}
					onKeyUp={(e) => props.onKeyUp?.(e)}
					onBlur={() => {
						setInputFocus(false);
						props.onBlur?.();
					}}
				/>
				<Show when={props.type === "password"}>
					<button
						type="button"
						class="absolute right-2.5 top-1/2 -translate-y-1/2 text-primary-hover hover:text-primary transition-colors"
						onClick={() => {
							setPasswordVisible(!passwordVisible());
						}}
						tabindex={-1}
					>
						<Show when={passwordVisible()}>
							<TbOutlineEyeOff size={18} class="text-muted" />
						</Show>
						<Show when={!passwordVisible()}>
							<TbOutlineEye size={18} class="text-muted" />
						</Show>
					</button>
				</Show>
				<FormTooltip copy={props.copy?.tooltip} theme={"full"} />
			</div>
			<FieldFeedback
				id={props.id}
				describedBy={props.copy?.describedBy}
				errors={props.errors}
			/>
		</div>
	);
};
