import { DropdownMenu as KobalteMenu } from "@kobalte/core/dropdown-menu";
import type { JSX } from "@solidjs/web";
import classNames from "classnames";
import { TbOutlineChevronRight } from "solid-icons/tb";
import { type Component, Show, useContext } from "solid-js";
import {
	type MenuItemVariant,
	menuItemClasses,
} from "@/components/Menu/itemClasses";
import { MenuContext } from "@/components/Menu/MenuContext";
import { menuPanelClasses } from "@/components/Menu/panelClasses";
import { useLayer } from "@/hooks/useLayer/useLayer";

export interface MenuSubProps {
	label: string;
	icon?: JSX.Element;
	/** Content shown at the end of the trigger, such as the current value. */
	end?: JSX.Element;
	variant?: MenuItemVariant;
	disabled?: boolean;
	/** Looks disabled but can still be opened. */
	unavailable?: boolean;
	/** Applied to the trigger. */
	class?: string;
	children: JSX.Element;
}

/** A nested menu, opened from an item in the parent menu. */
const MenuSub: Component<MenuSubProps> = (props) => {
	// ----------------------------------------
	// State & Hooks
	const layer = useLayer();
	const menu = useContext(MenuContext);

	// ----------------------------------------
	// Render
	return (
		<KobalteMenu.Sub>
			<KobalteMenu.SubTrigger
				data-menu-row
				data-menu-sub-trigger
				textValue={props.label}
				disabled={props.disabled}
				onClick={(event) => event.stopPropagation()}
				class={menuItemClasses(props)}
			>
				<Show when={props.icon}>{props.icon}</Show>
				<span class="line-clamp-1 mr-2.5 flex-1">{props.label}</span>
				<Show when={props.end}>{props.end}</Show>
				<TbOutlineChevronRight size={14} />
			</KobalteMenu.SubTrigger>
			<KobalteMenu.Portal>
				<KobalteMenu.SubContent
					data-menu-sub-content
					data-drawer-ignore
					class={classNames(
						"ml-1",
						menuPanelClasses({ dividers: menu.dividers() }),
					)}
					style={{ "z-index": layer ? layer() + 1 : undefined }}
				>
					{props.children}
				</KobalteMenu.SubContent>
			</KobalteMenu.Portal>
		</KobalteMenu.Sub>
	);
};

export default MenuSub;
