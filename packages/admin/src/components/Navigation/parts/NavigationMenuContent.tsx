import { useLocation } from "@solidjs/router";
import type { Permission } from "@types";
import classNames from "classnames";
import { type Component, createMemo, For, Match, Show, Switch } from "solid-js";
import { routes as extensionRoutes } from "virtual:lucid-admin";
import CollectionNavLink, {
	getCollectionNavigationHref,
} from "@/components/CollectionNavLink/CollectionNavLink";
import { NavigationLink } from "@/components/NavigationLink/NavigationLink";
import constants from "@/constants";
import { Permissions } from "@/constants/permissions";
import api from "@/services/api";
import siteStore from "@/store/siteStore/siteStore";
import userStore from "@/store/userStore/userStore";
import T from "@/translations";
import { getAgentAccess } from "@/utils/agent-access";
import { aiUsageHref } from "@/utils/ai-usage";
import { canViewDeploys } from "@/utils/deploys";
import helpers from "@/utils/helpers";
import { getHomeView } from "@/utils/home-view";
import { canOpenSingle } from "@/utils/home-widgets";
import { isNavigationLinkActive } from "@/utils/navigation";
import { canTakePartInRequests } from "@/utils/requests";
import {
	getNavigationGroups,
	type NavigationGroup,
} from "../navigation-groups";
import NavigationAccountMenu from "./NavigationAccountMenu";
import { NavigationBugReport } from "./NavigationBugReport";
import { NavigationDeploys } from "./NavigationDeploys";
import { NavigationSection } from "./NavigationSection";
import { NavigationVersion } from "./NavigationVersion";

/**
 * The scrollable link list and pinned account footer shared by the desktop
 * sidebar and the mobile drawer. Visibility follows the user's permissions.
 */
export const NavigationMenuContent: Component<{
	class?: string;
	onNavigate?: () => void;
}> = (props) => {
	// ----------------------------------
	// State & Hooks
	const location = useLocation();
	const logout = api.auth.useLogout();
	const collections = api.collections.useGetAll({
		queryParams: {},
		staleTime: constants.configStaleTime,
	});
	const deploys = api.deploys.useGetMultiple({
		enabled: canViewDeploys,
	});

	// ----------------------------------
	// Functions
	const can = (permission: Permission) =>
		userStore.get.hasPermission([permission]).all;
	const isActive = (href: string, exact?: boolean) =>
		isNavigationLinkActive(location.pathname, href, exact);
	const getGroupName = (group: NavigationGroup) =>
		group.label ? helpers.getLocaleValue({ value: group.label }) : "";

	// ----------------------------------
	// Memos
	const permissions = createMemo(() => {
		const settings = can(Permissions.SettingsRead);

		return {
			media: can(Permissions.MediaRead),
			emails: can(Permissions.EmailRead),
			users: can(Permissions.UsersRead),
			roles: can(Permissions.RolesRead),
			jobs: can(Permissions.JobsRead),
			systemDiagnostics: settings,
			integrations:
				can(Permissions.IntegrationsRead) || can(Permissions.ConnectionUpdate),
			aiUsage: settings && siteStore.get.hasAnyAiFeatureEnabled(),
			translations: settings && siteStore.get.isAiFeatureEnabled("translation"),
			agent:
				getAgentAccess().all.length > 0 || getAgentAccess().manageAllRoutines,
			requests: canTakePartInRequests(collections.data?.data ?? []),
			deploys: canViewDeploys() && (deploys.data?.data.length ?? 0) > 0,
		};
	});
	const visibleCollections = createMemo(() => {
		const collectionList = collections.data?.data ?? [];
		return [
			...collectionList.filter((collection) => collection.mode === "multiple"),
			...collectionList.filter(
				(collection) =>
					collection.mode === "single" && canOpenSingle(collection),
			),
		];
	});
	const ungroupedCollections = createMemo(() =>
		visibleCollections().filter((collection) => !collection.group),
	);
	const showFallbackCollections = createMemo(
		() =>
			collections.isLoading ||
			collections.isError ||
			ungroupedCollections().length > 0,
	);
	const navigationGroups = createMemo(() =>
		getNavigationGroups({
			collections: collections.isSuccess ? visibleCollections() : [],
			routes: extensionRoutes.filter(
				(route) =>
					route.access === "public" ||
					!route.permission ||
					userStore.get.meetsRequirement(route.permission),
			),
			extensionsLabel: T()("common.extensions"),
		}),
	);
	//* an open chat belongs to Chat, not History
	const chatActive = createMemo(() => isActive("/admin/agent/chats"));

	// ----------------------------------
	// Render
	return (
		<div class={classNames("flex min-h-0 flex-1 flex-col", props.class)}>
			<div class="relative flex min-h-0 flex-1 flex-col">
				<nav class="min-h-0 flex-1 overflow-y-auto scrollbar px-4 pt-4 pb-6">
					<ul data-navigation-single>
						<NavigationLink
							href="/admin"
							icon="home"
							title={T()("common.home")}
						/>
						<NavigationLink
							href="/admin/media"
							icon="media"
							title={T()("media.library.title")}
							permission={permissions().media}
						/>
						<NavigationLink
							href="/admin/emails"
							icon="email"
							title={T()("email.activity")}
							permission={permissions().emails}
						/>
					</ul>

					<Show when={permissions().agent}>
						<NavigationSection
							id="lucid:agent"
							title={T()("routes.agent.title")}
							active={isActive("/admin/agent")}
						>
							<Show
								when={
									getHomeView() !== "ask" && getAgentAccess().chat.length > 0
								}
							>
								<NavigationLink
									href="/admin/agent"
									exact={true}
									active={chatActive()}
									icon="chat"
									title={T()("routes.agent.chat")}
								/>
							</Show>
							<NavigationLink
								href="/admin/agent/history"
								icon="history"
								title={T()("routes.agent.history")}
								permission={getAgentAccess().all.length > 0}
							/>
							<NavigationLink
								href="/admin/agent/routines"
								permission={
									getAgentAccess().ownRoutines.length > 0 ||
									getAgentAccess().codeRoutines.length > 0 ||
									getAgentAccess().manageAllRoutines
								}
								icon="routines"
								title={T()("routes.agent.routines")}
							/>
							<NavigationLink
								href="/admin/agent/memories"
								permission={
									getAgentAccess().chat.length > 0 &&
									(siteStore.get.ai.memory.personal ||
										siteStore.get.ai.memory.shared)
								}
								icon="memories"
								title={T()("routes.agent.memories")}
							/>
						</NavigationSection>
					</Show>

					<Show when={permissions().requests}>
						<NavigationSection
							id="lucid:review"
							title={T()("routes.review.title")}
							active={isActive("/admin/review") || isActive("/admin/requests")}
						>
							<NavigationLink
								href="/admin/review"
								exact={true}
								icon="publishing"
								title={T()("common.overview")}
							/>
							<NavigationLink
								href="/admin/requests"
								icon="requests"
								title={T()("requests.title")}
							/>
						</NavigationSection>
					</Show>

					{/* Collection and extension groups */}
					<For each={navigationGroups()}>
						{(group) => (
							<NavigationSection
								id={group.key}
								title={getGroupName(group) || group.key}
								capitalize={!getGroupName(group)}
								active={group.items.some((item) =>
									isActive(
										item.kind === "collection"
											? getCollectionNavigationHref(item.collection)
											: item.path,
									),
								)}
							>
								<For each={group.items}>
									{(item) =>
										item.kind === "collection" ? (
											<CollectionNavLink collection={item.collection} />
										) : (
											<NavigationLink
												href={item.path}
												icon={item.navigation.icon ?? "extensions"}
												title={helpers.getLocaleValue({
													value: item.navigation.label,
												})}
											/>
										)
									}
								</For>
							</NavigationSection>
						)}
					</For>

					<Show when={showFallbackCollections()}>
						<NavigationSection
							id="lucid:collections"
							title={T()("common.collections")}
							active={ungroupedCollections().some((collection) =>
								isActive(getCollectionNavigationHref(collection)),
							)}
						>
							<Switch>
								<Match when={collections.isLoading}>
									<li class="skeleton block h-7.5 w-full mb-0.5" />
									<li class="skeleton block h-7.5 w-full mb-0.5" />
									<li class="skeleton block h-7.5 w-full" />
								</Match>
								<Match when={collections.isError}>
									<li class="bg-background rounded-md p-2">
										<p class="text-xs text-center">
											{T()("errors.collections.load.failed")}
										</p>
									</li>
								</Match>
								<Match when={true}>
									<For each={ungroupedCollections()}>
										{(collection) => (
											<CollectionNavLink collection={collection} />
										)}
									</For>
								</Match>
							</Switch>
						</NavigationSection>
					</Show>

					<Show when={permissions().users || permissions().roles}>
						<NavigationSection
							id="lucid:access"
							defaultOpen={false}
							title={T()("permissions.groups.access.and")}
							active={isActive("/admin/users") || isActive("/admin/roles")}
						>
							<NavigationLink
								href="/admin/users"
								icon="users"
								title={T()("users.accounts")}
								permission={permissions().users}
							/>
							<NavigationLink
								href="/admin/roles"
								icon="roles"
								title={T()("roles.management")}
								permission={permissions().roles}
							/>
						</NavigationSection>
					</Show>

					<Show
						when={
							permissions().systemDiagnostics ||
							permissions().integrations ||
							permissions().deploys ||
							permissions().jobs ||
							permissions().aiUsage
						}
					>
						<NavigationSection
							id="lucid:system"
							defaultOpen={false}
							title={T()("common.system")}
							active={isActive("/admin/system")}
						>
							<NavigationLink
								href="/admin/system/operations"
								icon="settings"
								title={T()("common.operations")}
								permission={permissions().systemDiagnostics}
							/>
							<NavigationLink
								href="/admin/system/notifications"
								icon="notifications"
								title={T()("notifications.title")}
								permission={permissions().systemDiagnostics}
							/>
							<NavigationLink
								href="/admin/system/translations"
								icon="translations"
								title={T()("routes.system.translations.title")}
								permission={permissions().translations}
							/>
							<NavigationLink
								href="/admin/system/integrations"
								icon="integrations"
								title={T()("routes.system.integrations.title")}
								permission={permissions().integrations}
							/>
							<NavigationLink
								href={aiUsageHref}
								icon="usage"
								title={T()("common.ai.usage")}
								permission={permissions().aiUsage}
							/>
							<NavigationLink
								href="/admin/system/deploys"
								icon="publishing"
								title={T()("routes.system.deploys.title")}
								permission={permissions().deploys}
							/>
							<NavigationLink
								href="/admin/system/jobs"
								icon="queue"
								title={T()("routes.system.jobs.title")}
								permission={permissions().jobs}
							/>
							<NavigationLink
								href="/admin/system/diagnostics"
								icon="overview"
								title={T()("common.diagnostics")}
								permission={permissions().systemDiagnostics}
							/>
						</NavigationSection>
					</Show>
				</nav>
				{/* Fades links into the pinned logo and account areas as they scroll */}
				<div
					aria-hidden="true"
					class="pointer-events-none absolute inset-x-0 -top-px h-4 bg-linear-to-b from-sidebar to-transparent"
				/>
				<div
					aria-hidden="true"
					class="pointer-events-none absolute inset-x-0 -bottom-px h-6 bg-linear-to-t from-sidebar to-transparent"
				/>
			</div>

			<div class="px-4 pt-3 pb-4">
				<Show when={permissions().deploys}>
					<NavigationDeploys
						deploys={deploys.data?.data ?? []}
						onNavigate={props.onNavigate}
					/>
				</Show>
				<Show when={userStore.get.user}>
					{(user) => (
						<NavigationAccountMenu
							user={user()}
							logoutPending={logout.action.isPending}
							onLogout={() => logout.action.mutate({})}
							onNavigate={props.onNavigate}
						/>
					)}
				</Show>
				<div
					class={classNames("mt-2 flex items-center", {
						"justify-between ps-2": permissions().systemDiagnostics,
						"justify-center": !permissions().systemDiagnostics,
					})}
				>
					<NavigationVersion
						checkUpdates={permissions().systemDiagnostics}
						onNavigate={props.onNavigate}
					/>
					<Show when={permissions().systemDiagnostics}>
						<NavigationBugReport />
					</Show>
				</div>
			</div>
		</div>
	);
};
