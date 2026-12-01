import type { JSX } from "@solidjs/web";
import classNames from "classnames";
import type { Component } from "solid-js";

export type ModalBodyPadding = "none" | "md";

export interface ModalBodyProps {
	/** @default "md" */
	padding?: ModalBodyPadding;
	class?: string;
	children: JSX.Element;
}

/** The modal's main content. */
export const ModalBody: Component<ModalBodyProps> = (props) => {
	// ----------------------------------------
	// Render
	return (
		<div
			data-modal-body
			class={classNames(
				//* keeps content z-indexes, like media previews, beneath the sticky footer
				"isolate",
				{
					// The header already supplies the gap when one is present.
					"px-4 md:px-6 py-4 md:py-5 [[data-modal-header]+&]:pt-0":
						props.padding === undefined || props.padding === "md",
				},
				props.class,
			)}
		>
			{props.children}
		</div>
	);
};
