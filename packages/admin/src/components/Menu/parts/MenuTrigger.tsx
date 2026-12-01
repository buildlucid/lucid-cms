import {
	type DropdownMenuTriggerProps,
	DropdownMenu as KobalteMenu,
} from "@kobalte/core/dropdown-menu";
import type { JSX } from "@solidjs/web";
import classNames from "classnames";
import { type Component, omit } from "solid-js";

//* Kobalte's own props win where they're typed narrower than the button's, eg. no attribute-removing `false`
export type MenuTriggerProps = Omit<
	JSX.ButtonHTMLAttributes<HTMLButtonElement>,
	keyof DropdownMenuTriggerProps
> &
	DropdownMenuTriggerProps & {
		class?: string;
	};

/** The button that opens the menu. */
const MenuTrigger: Component<MenuTriggerProps> = (props) => {
	// ----------------------------------------
	// State & Hooks
	const rest = omit(props, "class", "children");

	// ----------------------------------------
	// Render
	return (
		<KobalteMenu.Trigger
			{...rest}
			data-menu-trigger
			class={classNames("dropdown-trigger", props.class)}
		>
			{props.children}
		</KobalteMenu.Trigger>
	);
};

export default MenuTrigger;
