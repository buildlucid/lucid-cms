import { type Component, Show, useContext } from "solid-js";
import { FormErrorMessage } from "@/components/FormErrorMessage/FormErrorMessage";
import { FieldContext } from "../FieldContext";

export interface FieldErrorProps {
	class?: string;
}

/** Shows the errors passed to Field.Root. Renders nothing without them. */
export const FieldError: Component<FieldErrorProps> = (props) => {
	// ----------------------------------------
	// State & Hooks
	const { id, errors } = useContext(FieldContext);

	// ----------------------------------------
	// Render
	return (
		<Show when={errors() !== undefined}>
			<div data-field-error class={props.class}>
				<FormErrorMessage id={id()} errors={errors()} />
			</div>
		</Show>
	);
};
