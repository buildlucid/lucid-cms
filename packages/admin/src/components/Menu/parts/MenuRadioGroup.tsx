import { DropdownMenu as KobalteMenu } from "@kobalte/core/dropdown-menu";
import type { JSX } from "@solidjs/web";
import type { Component } from "solid-js";

export interface MenuRadioGroupProps {
	value?: string;
	onChange: (_value: string) => void;
	children: JSX.Element;
}

/** A group of radio items where one can be selected. */
const MenuRadioGroup: Component<MenuRadioGroupProps> = (props) => {
	// ----------------------------------------
	// Render
	return (
		<KobalteMenu.RadioGroup
			data-menu-radio-group
			value={props.value}
			onChange={props.onChange}
		>
			{props.children}
		</KobalteMenu.RadioGroup>
	);
};

export default MenuRadioGroup;
