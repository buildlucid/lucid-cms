import type { JSX } from "@solidjs/web";
import type { ErrorResult, FieldError } from "@types";
import classnames from "classnames";
import { type Component, omit, Show } from "solid-js";
import Field from "@/components/Field/Field";

export interface TextareaProps extends Omit<
	JSX.TextareaHTMLAttributes<HTMLTextAreaElement>,
	"id" | "name" | "value" | "onChange" | "onInput" | "class"
> {
	id: string;
	name: string;
	value: string;
	onChange: (_value: string) => void;
	label?: string;
	description?: string;
	errors?: ErrorResult | FieldError;
	labelStart?: JSX.Element;
	labelEnd?: JSX.Element;
	/** Lets the user resize the textarea vertically. */
	resize?: boolean;
	/** Applied to the field. Target `[data-textarea-control]` for the textarea. */
	class?: string;
	required?: boolean;
	disabled?: boolean;
}

/**
 * A multi-line text input with a label, description and validation errors.
 * Other textarea attributes are passed to the `<textarea>`.
 *
 * @example
 * ```tsx
 * import { Textarea } from "@lucidcms/admin/components";
 * import { useTranslation } from "@lucidcms/admin/hooks";
 *
 * const { t } = useTranslation();
 *
 * return (
 * 	<Textarea
 * 		id="summary"
 * 		name="summary"
 * 		label={t("common.summary")}
 * 		value={summary()}
 * 		onChange={setSummary}
 * 		rows={4}
 * 	/>
 * );
 * ```
 */
const Textarea: Component<TextareaProps> = (props) => {
	// ----------------------------------------
	// State & Hooks
	const rest = omit(
		props,
		"id",
		"name",
		"value",
		"onChange",
		"label",
		"description",
		"errors",
		"labelStart",
		"labelEnd",
		"resize",
		"class",
	);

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
			<textarea
				{...rest}
				data-textarea-control
				id={props.id}
				name={props.name}
				value={props.value}
				rows={rest.rows ?? 6}
				class={classnames(
					"focus-field text-sm text-subtitle w-full block placeholder:text-muted disabled:cursor-not-allowed disabled:opacity-50 bg-input border border-border rounded-md px-2.5 py-2 transition-colors",
					props.resize ? "resize-y" : "resize-none",
				)}
				aria-describedby={
					props.description ? `${props.id}-description` : undefined
				}
				onInput={(event) => props.onChange(event.currentTarget.value)}
			/>
			<Field.Error />
			<Show when={props.description}>
				{(description) => (
					<Field.Description>{description()}</Field.Description>
				)}
			</Show>
		</Field.Root>
	);
};

export default Textarea;
