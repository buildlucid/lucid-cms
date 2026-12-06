import type { JSX } from "@solidjs/web";
import classNames from "classnames";
import {
	type Component,
	createEffect,
	createMemo,
	createSignal,
	Show,
} from "solid-js";
import AgentPanel from "@/components/AgentPanel/AgentPanel";
import FullPageLoading from "@/components/FullPageLoading/FullPageLoading";
import { Navigation } from "@/components/Navigation/Navigation";
import PageLayout from "@/components/PageLayout/PageLayout";
import ShortcutFeedback from "@/components/ShortcutFeedback/ShortcutFeedback";
import ShortcutsModal from "@/components/ShortcutsModal/ShortcutsModal";
import constants from "@/constants";
import { AgentSessionProvider } from "@/hooks/useAgentSession/useAgentSession";
import { useInterfaceDirection } from "@/hooks/useInterfaceDirection/useInterfaceDirection";
import { useMediaQuery } from "@/hooks/useMediaQuery/useMediaQuery";
import api from "@/services/api";
import aiModalsStore from "@/store/aiModalsStore/aiModalsStore";
import navigationStore from "@/store/navigationStore/navigationStore";
import siteStore from "@/store/siteStore/siteStore";
import lazyPage, { LazyPageFallback } from "@/utils/lazy-page";

const MediaAltGenerationModal = lazyPage(
	() => import("@/components/MediaAltGenerationModal/MediaAltGenerationModal"),
);
const MediaGenerationModal = lazyPage(
	() => import("@/components/MediaGenerationModal/MediaGenerationModal"),
);

const NavigationShell: Component<{
	children?: JSX.Element;
}> = (props) => {
	// ----------------------------------
	// Hooks
	const interfaceDirection = useInterfaceDirection();
	const desktop = useMediaQuery("(width >= 48rem)");
	const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
	let mainRef: HTMLElement | undefined;

	// ----------------------------------
	// Mutations & Queries
	const locales = api.locales.useGetMultiple({
		queryParams: {},
		staleTime: constants.configStaleTime,
	});
	const connection = api.connection.useGetStatus({
		queryParams: {},
	});
	const settings = api.settings.useGetSettings({
		queryParams: {
			include: {
				ai: true,
				site: true,
			},
		},
		staleTime: constants.configStaleTime,
	});

	// ----------------------------------
	// Memos
	const isLoading = createMemo(() => {
		return locales.isLoading || connection.isLoading || settings.isLoading;
	});
	//* pages render once the stores are filled, so guards such as the agent's see real values
	const [synced, setSynced] = createSignal(false);
	const isSuccess = createMemo(() => {
		return locales.isSuccess && connection.isSuccess && settings.isSuccess;
	});
	//* Mount AI modals on first open and keep them mounted for close animations.
	const altGenerationOpened = createMemo<boolean>(
		(was = false) => was || aiModalsStore.isOpen("mediaAltGeneration"),
	);
	const generationOpened = createMemo<boolean>(
		(was = false) => was || aiModalsStore.isOpen("mediaGeneration"),
	);

	// ------------------------------------------------------
	// Effects
	createEffect(
		() => ({
			connection: connection.isSuccess
				? { status: connection.data.data }
				: undefined,
			settings: settings.isSuccess
				? { ai: settings.data.data.ai, site: settings.data.data.site }
				: undefined,
		}),
		(loaded) => {
			if (loaded.connection) {
				siteStore.setConnection(loaded.connection.status);
			}

			if (loaded.settings) {
				siteStore.setAi(loaded.settings.ai);
				siteStore.setSite(loaded.settings.site);
			}

			if (loaded.connection && loaded.settings) setSynced(true);
		},
	);
	//* the sidebar's column opens or closes in one step, so the content slides that distance back into place rather than reflowing every frame
	createEffect(
		() => navigationStore.get.tucked,
		(tucked) => {
			if (!mainRef || !desktop() || reducedMotion()) return;
			//* Match the sidebar width and easing.
			const theme = getComputedStyle(document.documentElement);
			const width = theme.getPropertyValue("--spacing-sidebar").trim();
			if (!width) return;

			const direction = tucked === interfaceDirection.isLtr() ? 1 : -1;
			mainRef.animate(
				[
					{ translate: `calc(${width} * ${direction}) 0` },
					{ translate: "0 0" },
				],
				{
					duration: 300,
					easing: theme.getPropertyValue("--ease-emphasized").trim() || "ease",
				},
			);
		},
		{ defer: true },
	);

	// ------------------------------------------------------
	// Render
	return (
		<Show when={isLoading() || isSuccess()}>
			<AgentSessionProvider>
				<div class="grid grid-cols-1 md:grid-cols-main-layout min-h-full relative">
					<Navigation />
					<main
						ref={mainRef}
						class={classNames(
							"relative flex flex-col md:mt-4 px-4 md:px-0 w-full min-w-0",
							navigationStore.get.tucked
								? "md:px-2 md:min-w-[calc(100vw-var(--spacing-agent-panel)-(--spacing(4)))]"
								: {
										"md:pr-4": interfaceDirection.isLtr(),
										"md:pl-4": interfaceDirection.isRtl(),
										"md:min-w-[calc(100vw-var(--spacing-sidebar)-var(--spacing-agent-panel)-(--spacing(4)))]": true,
									},
						)}
						aria-busy={isLoading() ? "true" : undefined}
					>
						<Show
							when={isSuccess() && synced()}
							fallback={
								<PageLayout.Root>
									<PageLayout.Body>
										<div />
									</PageLayout.Body>
								</PageLayout.Root>
							}
						>
							<LazyPageFallback value={() => <PageLayout.Root />}>
								{props.children}
							</LazyPageFallback>
						</Show>
						<Show when={isLoading()}>
							<FullPageLoading />
						</Show>
					</main>
					<Show when={isSuccess() && synced()}>
						<AgentPanel />
						<Show when={altGenerationOpened()}>
							<MediaAltGenerationModal />
						</Show>
						<Show when={generationOpened()}>
							<MediaGenerationModal />
						</Show>
						<ShortcutsModal />
						<ShortcutFeedback />
					</Show>
				</div>
			</AgentSessionProvider>
		</Show>
	);
};

export default NavigationShell;
