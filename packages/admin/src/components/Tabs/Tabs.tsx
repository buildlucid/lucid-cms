import { TabsNav } from "./parts/TabsNav";
import { TabsRoot } from "./parts/TabsRoot";

export type { TabsNavItem, TabsNavProps } from "./parts/TabsNav";
export type { TabsIconItem, TabsItem, TabsRootProps } from "./parts/TabsRoot";
export type { TabsSize, TabsVariant } from "./tabsClasses";

/**
 * A row of tabs. `Tabs.Root` switches between views, and `Tabs.Nav` links
 * between pages and highlights the current one. Tabs can show an icon before
 * their label. An `iconOnly` row, such as a toolbar switch, shows just the
 * icons and names each tab with a tooltip.
 *
 * @example
 * ```tsx
 * import { Tabs } from "@lucidcms/admin/components";
 * import { useTranslation } from "@lucidcms/admin/hooks";
 *
 * const { t } = useTranslation();
 * const [tab, setTab] = createSignal("general");
 *
 * return (
 * 	<Tabs.Root
 * 		value={tab()}
 * 		onChange={setTab}
 * 		items={[
 * 			{ value: "general", label: t("settings.general") },
 * 			{ value: "social", label: t("settings.social") },
 * 		]}
 * 	/>
 * );
 * ```
 *
 * @example
 * ```tsx
 * <Tabs.Root
 * 	size="xs"
 * 	iconOnly
 * 	label={t("preview.appearance")}
 * 	value={scheme()}
 * 	onChange={setScheme}
 * 	items={[
 * 		{ value: "light", label: t("appearance.light"), icon: <SunIcon /> },
 * 		{ value: "dark", label: t("appearance.dark"), icon: <MoonIcon /> },
 * 	]}
 * />
 * ```
 */
const Tabs = {
	Root: TabsRoot,
	Nav: TabsNav,
};

export default Tabs;
