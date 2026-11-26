import { TbOutlineLock } from "solid-icons/tb";
import {
	type Component,
	createMemo,
	createSignal,
	Match,
	Show,
	Switch,
} from "solid-js";
import ActionMenu from "@/components/ActionMenu/ActionMenu";
import ErrorState from "@/components/ErrorState/ErrorState";
import Link from "@/components/Link/Link";
import PageLayout from "@/components/PageLayout/PageLayout";
import { usePageTitle } from "@/hooks/usePageTitle/usePageTitle";
import userStore from "@/store/userStore/userStore";
import T from "@/translations";
import { getGreeting } from "@/utils/greeting";
import { canUseAskView, getHomeView } from "@/utils/home-view";
import lazyPage, { LazyPageFallback } from "@/utils/lazy-page";
import HomeOverview from "./parts/HomeOverview";
import HomeViewSwitch from "./parts/HomeViewSwitch";

const AgentHome = lazyPage(() => import("@/components/AgentHome/AgentHome"));

/**
 * The admin's landing page. Ask opens on the agent's chat box, Overview on a
 * grid of widgets that users can customise and plugins can add to.
 */
const HomePage: Component = () => {
	// ----------------------------------------
	// State & Hooks
	usePageTitle(() => T()("common.home"));
	const [editing, setEditing] = createSignal(false);

	// ----------------------------------------
	// Memos
	const hasAnyPermissions = createMemo(() => {
		const user = userStore.get.user;
		if (!user) return true;
		return user.superAdmin === true || (user.permissions?.length ?? 0) > 0;
	});
	const greeting = createMemo(getGreeting);

	// ----------------------------------------
	// Render
	return (
		<Switch>
			<Match when={getHomeView() === "ask"}>
				<PageLayout.Root>
					<PageLayout.Body padding="md" class="blur-background">
						<div data-home-view="ask" class="flex grow flex-col">
							<div class="flex justify-end md:-mt-1">
								<HomeViewSwitch />
							</div>
							<LazyPageFallback.Provider value={() => null}>
								<AgentHome />
							</LazyPageFallback.Provider>
						</div>
					</PageLayout.Body>
				</PageLayout.Root>
			</Match>
			<Match when={getHomeView() === "overview"}>
				<PageLayout.Root>
					<PageLayout.Header
						title={greeting()}
						description={T()("home.overview.description")}
						actions={
							<Show when={hasAnyPermissions() && !editing()}>
								<Show when={canUseAskView()}>
									<HomeViewSwitch />
								</Show>
								<ActionMenu
									size="sm"
									placement="bottom-end"
									actions={[
										{
											type: "button",
											label: T()("home.customize"),
											icon: "pen",
											onClick: () => setEditing(true),
										},
									]}
								/>
							</Show>
						}
					/>
					<PageLayout.Body padding="md">
						<div data-home-view="overview" class="flex grow flex-col">
							<Show
								when={hasAnyPermissions()}
								fallback={
									<div class="flex flex-1 items-center justify-center">
										<ErrorState
											icon={<TbOutlineLock />}
											title={T()("home.no.access.title")}
											description={T()("home.no.access.description")}
											actions={
												<Link variant="primary" size="sm" href="/admin/account">
													{T()("home.no.access.account")}
												</Link>
											}
										/>
									</div>
								}
							>
								<HomeOverview
									editing={editing()}
									onEditingChange={setEditing}
								/>
							</Show>
						</div>
					</PageLayout.Body>
				</PageLayout.Root>
			</Match>
		</Switch>
	);
};

export default HomePage;
