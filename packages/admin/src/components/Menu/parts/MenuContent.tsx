import { DropdownMenu as KobalteMenu } from "@kobalte/core/dropdown-menu";
import type { JSX } from "@solidjs/web";
import classNames from "classnames";
import { type Component, createMemo } from "solid-js";
import { MenuContext } from "@/components/Menu/MenuContext";
import { menuPanelClasses } from "@/components/Menu/panelClasses";
import { useLayer } from "@/hooks/useLayer/useLayer";

export interface MenuContentProps {
	matchTriggerWidth?: boolean;
	/**
	 * Caps the height at 15rem for long lists.
	 */
	compact?: boolean;
	/** Shows lines between items. @default true */
	dividers?: boolean;
	class?: string;
	children: JSX.Element;
}

/** The menu panel that holds the items. */
const MenuContent: Component<MenuContentProps> = (props) => {
	// ----------------------------------------
	// State & Hooks
	const layer = useLayer();
	const dividers = createMemo(() => props.dividers ?? true);

	// ----------------------------------------
	// Render
	return (
		<MenuContext value={{ dividers }}>
			<KobalteMenu.Portal>
				<KobalteMenu.Content
					data-menu-content
					data-drawer-ignore
					class={classNames(
						menuPanelClasses({
							dividers: dividers(),
							compact: props.compact,
						}),
						props.class,
					)}
					style={{
						width: props.matchTriggerWidth
							? "var(--kb-popper-anchor-width)"
							: undefined,
						"z-index": layer ? layer() + 1 : undefined,
					}}
				>
					{props.children}
				</KobalteMenu.Content>
			</KobalteMenu.Portal>
		</MenuContext>
	);
};

export default MenuContent;
