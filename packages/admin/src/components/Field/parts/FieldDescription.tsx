import {
	type Component,
	createEffect,
	onCleanup,
	Show,
	useContext,
} from "solid-js";
import { FieldDescription as FieldDescriptionText } from "@/components/FieldDescription/FieldDescription";
import { FieldContext } from "../FieldContext";

export interface FieldDescriptionProps {
	class?: string;
	/** Defaults to the description of the field passed to Field.Root. */
	children?: string;
}

/**
 * Help text for the field, linked to the control for screen readers. `Field.Label` shows it as a
 * tooltip, and it only shows beneath the control when there's no label. Renders nothing without text.
 */
export const FieldDescription: Component<FieldDescriptionProps> = (props) => {
	// ----------------------------------------
	// State & Hooks
	const { id, field, setDescription, labelled } = useContext(FieldContext);

	// ----------------------------------------
	// Derived State
	const text = () => props.children ?? field()?.description;

	// ----------------------------------------
	// Effects
	createEffect(
		() => text() || undefined,
		(description) => {
			setDescription(description);
		},
	);
	onCleanup(() => setDescription(undefined));

	// ----------------------------------------
	// Render
	return (
		<Show when={text()}>
			{(text) => (
				<Show
					when={labelled()}
					fallback={
						<FieldDescriptionText
							id={id()}
							describedBy={text()}
							class={props.class}
						/>
					}
				>
					<span id={`${id()}-description`} class="sr-only">
						{text()}
					</span>
				</Show>
			)}
		</Show>
	);
};
