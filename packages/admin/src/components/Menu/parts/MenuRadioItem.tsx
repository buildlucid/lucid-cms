import { DropdownMenu as KobalteMenu } from "@kobalte/core/dropdown-menu";
import type { JSX } from "@solidjs/web";
import { TbOutlineCheck } from "solid-icons/tb";
import type { Component } from "solid-js";
import { menuItemClasses } from "@/components/Menu/itemClasses";

export interface MenuRadioItemProps {
	value: string;
	disabled?: boolean;
	class?: string;
	children: JSX.Element;
}

/** A radio item within `Menu.RadioGroup`. */
const MenuRadioItem: Component<MenuRadioItemProps> = (props) => {
	// ----------------------------------------
	// Render
	return (
		<KobalteMenu.RadioItem
			data-menu-row
			data-menu-radio-item
			value={props.value}
			disabled={props.disabled}
			class={menuItemClasses(props)}
		>
			<span class="flex-1">{props.children}</span>
			<KobalteMenu.ItemIndicator>
				<TbOutlineCheck class="size-3 text-primary" />
			</KobalteMenu.ItemIndicator>
		</KobalteMenu.RadioItem>
	);
};

export default MenuRadioItem;
