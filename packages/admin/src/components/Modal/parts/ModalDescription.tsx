import { Dialog } from "@kobalte/core/dialog";
import type { JSX } from "@solidjs/web";
import classNames from "classnames";
import type { Component } from "solid-js";

export interface ModalDescriptionProps {
	class?: string;
	children: JSX.Element;
}

/** The modal's description, announced by screen readers with the title. */
export const ModalDescription: Component<ModalDescriptionProps> = (props) => {
	// ----------------------------------------
	// Render
	return (
		<Dialog.Description
			data-modal-description
			class={classNames("text-sm text-body", props.class)}
		>
			{props.children}
		</Dialog.Description>
	);
};
