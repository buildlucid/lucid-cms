import type { JSX } from "@solidjs/web";
import classNames from "classnames";
import { type Component, Show, useContext } from "solid-js";
import { ModalContext } from "../ModalContext";
import { ModalCloseButton } from "./ModalCloseButton";

export interface ModalHeaderProps {
	/** Shown before the close button. */
	actions?: JSX.Element;
	class?: string;
	children: JSX.Element;
}

/**
 * The top of the modal, for the title and description. Includes a close
 * button when the modal is dismissible.
 */
export const ModalHeader: Component<ModalHeaderProps> = (props) => {
	// ----------------------------------------
	// State & Hooks
	const { dismissible } = useContext(ModalContext);

	// ----------------------------------------
	// Render
	return (
		<div
			data-modal-header
			class={classNames(
				"flex items-start justify-between gap-4 px-4 md:px-6 py-4 md:py-5",
				props.class,
			)}
		>
			<div class="flex min-w-0 flex-col gap-1">{props.children}</div>
			<div class="flex min-w-max items-center gap-2">
				{props.actions}
				<Show when={dismissible()}>
					<ModalCloseButton />
				</Show>
			</div>
		</div>
	);
};
