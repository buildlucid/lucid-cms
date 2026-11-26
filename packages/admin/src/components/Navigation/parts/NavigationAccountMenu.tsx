import packageJson from "@lucidcms/admin/package.json" with { type: "json" };
import type { User } from "@types";
import classNames from "classnames";
import {
	TbOutlineBook,
	TbOutlineBug,
	TbOutlineChevronDown,
	TbOutlineCircleHalf2,
	TbOutlineExternalLink,
	TbOutlineKeyboard,
	TbOutlineLanguage,
	TbOutlineLogout,
	TbOutlineUser,
} from "solid-icons/tb";
import { type Component, createMemo, createSignal, For, Show } from "solid-js";
import Menu from "@/components/Menu/Menu";
import { openShortcutsModal } from "@/components/ShortcutsModal/ShortcutsModal";
import StatusIndicator from "@/components/StatusIndicator/StatusIndicator";
import UserDisplay from "@/components/UserDisplay/UserDisplay";
import constants from "@/constants";
import api from "@/services/api";
import siteStore from "@/store/siteStore/siteStore";
import themeStore, {
	type ThemePreference,
} from "@/store/themeStore/themeStore";
import T, { getLocale, localesConfig, setLocale } from "@/translations";
import lazyPage from "@/utils/lazy-page";
import { shortcuts } from "@/utils/shortcuts";
import spawnToast from "@/utils/spawn-toast";

const BugReportModal = lazyPage(
	() => import("@/components/BugReportModal/BugReportModal"),
);

/**
 * The account card at the foot of the sidebar and its menu, which ends with the admin version.
 * People who can see diagnostics also get bug reporting and a marker when packages have updates.
 */
const NavigationAccountMenu: Component<{
	user: Pick<User, "username" | "firstName" | "lastName" | "profilePicture">;
	/** Adds bug reporting and the package update check. */
	diagnostics?: boolean;
	logoutPending?: boolean;
	onLogout?: () => void;
	onNavigate?: () => void;
}> = (props) => {
	// -------------------------------
	// State & Hooks
	const [isOpen, setIsOpen] = createSignal(false);
	const [reportOpen, setReportOpen] = createSignal(false);

	// -------------------------------
	// Queries
	const updates = api.diagnostics.useGetPackageUpdates({
		queryParams: {},
		enabled: () => props.diagnostics === true,
	});

	// -------------------------------
	// Memos
	const updateAvailable = createMemo(
		() =>
			props.diagnostics === true &&
			(updates.data?.data ?? []).some(
				(update) => update.status === "available",
			),
	);
	//* bug reports go through the Lucid connection
	const connected = createMemo(
		() => siteStore.get.connection?.status === "connected",
	);
	//* mounted on first open and kept for the closing animation
	const reportOpened = createMemo((was: boolean) => was || reportOpen(), false);
	const themeOptions = createMemo<
		Array<{ label: string; value: ThemePreference }>
	>(() => [
		{
			label: T()("settings.interface.cms.appearance.system"),
			value: "system",
		},
		{
			label: T()("settings.interface.cms.appearance.light"),
			value: "light",
		},
		{
			label: T()("settings.interface.cms.appearance.dark"),
			value: "dark",
		},
	]);
	const selectedThemeLabel = createMemo(
		() =>
			themeOptions().find((option) => option.value === themeStore.preference())
				?.label ?? T()("settings.interface.cms.appearance.system"),
	);
	const selectedLocaleLabel = createMemo(
		() =>
			localesConfig.find((locale) => locale.code === getLocale())?.name ??
			getLocale(),
	);

	// -------------------------------
	// Functions
	const reportBug = () => {
		if (!connected()) {
			spawnToast({ title: T()("bug.report.unavailable"), status: "info" });
			return;
		}
		props.onNavigate?.();
		setReportOpen(true);
	};

	// -------------------------------
	// Render
	return (
		<>
			<Menu.Root
				placement="top-start"
				gutter={8}
				open={isOpen()}
				onOpenChange={setIsOpen}
			>
				<Menu.Trigger
					class="group flex w-full items-center gap-2.5 rounded-xl border border-border bg-input px-3 py-2 text-start transition-colors hover:bg-card-hover data-expanded:bg-card-hover dark:hover:bg-card dark:data-expanded:bg-card"
					aria-label={T()("routes.account.title")}
				>
					<div class="min-w-0 flex-1 overflow-hidden">
						<UserDisplay user={props.user} variant="stacked" size="sm" />
					</div>
					<Show when={updateAvailable()}>
						<StatusIndicator
							variant="warning"
							size="xs"
							label={T()("diagnostics.packages.updates.available")}
							class="text-warning motion-safe:animate-status-pulse"
						/>
					</Show>
					<TbOutlineChevronDown
						class={classNames(
							"mr-1 size-3 shrink-0 text-muted transition-transform duration-200 group-hover:text-icon",
							{
								"rotate-180": isOpen(),
							},
						)}
					/>
				</Menu.Trigger>

				<Menu.Content matchTriggerWidth class="min-w-52 shadow-floating">
					<Menu.Item
						href="/admin/account"
						icon={<TbOutlineUser class="size-3.5 shrink-0" />}
						onSelect={props.onNavigate}
					>
						{T()("routes.account.title")}
					</Menu.Item>
					<Menu.Item
						href={constants.documentationUrl}
						target="_blank"
						rel="noreferrer"
						icon={<TbOutlineBook class="size-3.5 shrink-0" />}
						end={<TbOutlineExternalLink class="size-2.5 shrink-0" />}
					>
						{T()("common.documentation")}
					</Menu.Item>
					<Menu.Item
						icon={<TbOutlineKeyboard class="size-3.5 shrink-0" />}
						end={
							<kbd class="font-sans text-xs text-muted">
								{shortcuts.showShortcuts.hotkey}
							</kbd>
						}
						onSelect={() => {
							props.onNavigate?.();
							openShortcutsModal();
						}}
					>
						{T()("shortcuts.title")}
					</Menu.Item>
					<Menu.Sub
						label={T()("settings.interface.cms.appearance.title")}
						icon={<TbOutlineCircleHalf2 class="size-3.5 shrink-0" />}
						end={
							<span class="max-w-16 truncate text-xs text-muted">
								{selectedThemeLabel()}
							</span>
						}
					>
						<Menu.RadioGroup
							value={themeStore.preference()}
							onChange={(value) =>
								themeStore.setThemePreference(value as ThemePreference)
							}
						>
							<For each={themeOptions()}>
								{(option) => (
									<Menu.RadioItem value={option.value}>
										{option.label}
									</Menu.RadioItem>
								)}
							</For>
						</Menu.RadioGroup>
					</Menu.Sub>
					<Menu.Sub
						label={T()("settings.interface.cms.locale.title")}
						icon={<TbOutlineLanguage class="size-3.5 shrink-0" />}
						end={
							<span class="max-w-16 truncate text-xs text-muted">
								{selectedLocaleLabel()}
							</span>
						}
					>
						<Menu.RadioGroup value={getLocale()} onChange={setLocale}>
							<For each={localesConfig}>
								{(locale) => (
									<Menu.RadioItem value={locale.code}>
										{locale.name || locale.code}
									</Menu.RadioItem>
								)}
							</For>
						</Menu.RadioGroup>
					</Menu.Sub>
					<Show when={props.diagnostics}>
						<Menu.Item
							icon={<TbOutlineBug class="size-3.5 shrink-0" />}
							unavailable={!connected()}
							onSelect={reportBug}
						>
							{T()("bug.report.open")}
						</Menu.Item>
					</Show>
					<Menu.Item
						icon={<TbOutlineLogout class="size-3.5 shrink-0" />}
						loading={props.logoutPending}
						disabled={props.logoutPending}
						onSelect={props.onLogout}
					>
						{T()("common.logout")}
					</Menu.Item>
					<Menu.Separator />
					<Show
						when={updateAvailable()}
						fallback={
							<p class="px-2 py-1 text-2xs text-muted">
								v{packageJson.version}
							</p>
						}
					>
						<Menu.Item
							href="/admin/system/diagnostics"
							class="text-xs"
							icon={
								<StatusIndicator
									variant="warning"
									size="xs"
									class="mx-1 text-warning motion-safe:animate-status-pulse"
								/>
							}
							end={
								<span class="text-2xs text-muted">v{packageJson.version}</span>
							}
							onSelect={props.onNavigate}
						>
							{T()("diagnostics.packages.updates.available")}
						</Menu.Item>
					</Show>
				</Menu.Content>
			</Menu.Root>
			<Show when={reportOpened()}>
				<BugReportModal open={reportOpen()} onOpenChange={setReportOpen} />
			</Show>
		</>
	);
};

export default NavigationAccountMenu;
