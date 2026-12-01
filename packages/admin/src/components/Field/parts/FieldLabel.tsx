import type { JSX } from "@solidjs/web";
import { type Component, onSettled, useContext } from "solid-js";
import { FormLabel } from "@/components/FormLabel/FormLabel";
import { FieldContext } from "../FieldContext";

export interface FieldLabelProps {
	start?: JSX.Element;
	end?: JSX.Element;
	class?: string;
	/** Defaults to the label of the field passed to Field.Root. */
	children?: JSX.Element;
}

/**
 * The field's label, with the built-in input's markers when a field slot replaces it, and the
 * field's description as a tooltip.
 */
export const FieldLabel: Component<FieldLabelProps> = (props) => {
	// ----------------------------------------
	// State & Hooks
	const { id, required, focused, field, markers, description, setLabelled } =
		useContext(FieldContext);

	// ----------------------------------------
	// Lifecycle
	onSettled(() => {
		setLabelled(true);
		return () => setLabelled(false);
	});

	// ----------------------------------------
	// Render
	return (
		<FormLabel
			id={id()}
			label={props.children ?? field()?.label}
			focused={focused()}
			required={required()}
			theme="basic"
			markers={markers() !== undefined}
			localised={markers()?.localised}
			altLocaleError={markers()?.altLocaleError}
			fieldColumnIsMissing={markers()?.fieldColumnIsMissing}
			startSlot={props.start}
			rightSlot={props.end}
			description={description()}
			class={props.class}
		/>
	);
};
