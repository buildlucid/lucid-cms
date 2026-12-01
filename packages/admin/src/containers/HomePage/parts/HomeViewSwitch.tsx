import { TbOutlineLayoutGrid, TbOutlineWand } from "solid-icons/tb";
import type { Component } from "solid-js";
import Tabs from "@/components/Tabs/Tabs";
import userPreferencesStore, {
	type HomeView,
} from "@/store/userPreferencesStore/userPreferencesStore";
import T from "@/translations";
import { getHomeView } from "@/utils/home-view";
import { startViewTransition } from "@/utils/view-transition";

/** Switches Home between the chat box and the overview, and remembers the choice. */
const HomeViewSwitch: Component<{ class?: string }> = (props) => {
	// ----------------------------------------
	// Functions
	const select = (view: HomeView) => {
		if (getHomeView() === view) return;
		startViewTransition(() => userPreferencesStore.setHomeView(view), {
			ready: `[data-home-view="${view}"]`,
		});
	};

	// ----------------------------------------
	// Render
	return (
		<Tabs.Root
			size="sm"
			label={T()("home.view.label")}
			value={getHomeView()}
			onChange={select}
			class={props.class}
			items={[
				{
					value: "ask",
					label: T()("home.view.ask"),
					icon: <TbOutlineWand size={11} />,
				},
				{
					value: "overview",
					label: T()("home.view.overview"),
					icon: <TbOutlineLayoutGrid size={11} />,
				},
			]}
		/>
	);
};

export default HomeViewSwitch;
