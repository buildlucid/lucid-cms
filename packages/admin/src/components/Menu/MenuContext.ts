import { type Accessor, createContext } from "solid-js";

export interface MenuContextValue {
	dividers: Accessor<boolean>;
}

/** Lets nested menus match their parent's settings. */
export const MenuContext = createContext<MenuContextValue>({
	dividers: () => true,
});
