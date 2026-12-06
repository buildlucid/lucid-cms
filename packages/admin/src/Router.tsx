import {
	createRouter,
	intentPreload,
	type RouteDefinition,
	type RoutePreloadFuncArgs,
} from "@solidjs/router";
import { useQueryClient } from "@tanstack/solid-query";
import { routes as extensionRoutes } from "virtual:lucid-admin";
import AdminExtensionBoundary from "@/components/AdminExtensionBoundary/AdminExtensionBoundary";
import AuthenticatedRoutes from "@/components/AuthenticatedRoutes/AuthenticatedRoutes";
import AuthRoutes from "@/components/AuthRoutes/AuthRoutes";
import BareShell from "@/components/BareShell/BareShell";
import NavigationShell from "@/components/NavigationShell/NavigationShell";
import OAuthRoutes from "@/components/OAuthRoutes/OAuthRoutes";
import PublicRoutes from "@/components/PublicRoutes/PublicRoutes";
import { Permissions } from "@/constants/permissions";
import agentGuard from "@/guards/AgentGuard/AgentGuard";
import CollectionGuard from "@/guards/CollectionGuard/CollectionGuard";
import ConditionGuard from "@/guards/ConditionGuard/ConditionGuard";
import PermissionGuard from "@/guards/PermissionGuard/PermissionGuard";
import { documentQueryOptions } from "@/hooks/useDocumentState/document-query";
import { usePageTitle } from "@/hooks/usePageTitle/usePageTitle";
import { conversationQueryOptions } from "@/services/api/agent/useGetConversation";
import { messagesQueryOptions } from "@/services/api/agent/useGetMessages";
import { requestQueryOptions } from "@/services/api/requests/useGetSingle";
import siteStore from "@/store/siteStore/siteStore";
import userStore from "@/store/userStore/userStore";
import { getDeploysViewRequirement } from "@/utils/deploys";
import helpers from "@/utils/helpers";
import lazyPage from "@/utils/lazy-page";
import preloadDocumentListSlots from "@/utils/preload-document-list-slots";
import preloadDocumentSlots from "@/utils/preload-document-slots";
import PermissionSomeGuard from "./guards/PermissionSomeGuard/PermissionSomeGuard";

type LazyRoute = {
	preload: () => Promise<unknown>;
};

// Routes
const ComponentsRoute = lazyPage(
	() => import("@/containers/ComponentLibraryPage/ComponentLibraryPage"),
);
const LoginRoute = lazyPage(() => import("@/containers/LoginPage/LoginPage"));
const SetupRoute = lazyPage(() => import("@/containers/SetupPage/SetupPage"));
const ForgotPasswordRoute = lazyPage(
	() => import("@/containers/ForgotPasswordPage/ForgotPasswordPage"),
);
const ResetPasswordRoute = lazyPage(
	() => import("@/containers/ResetPasswordPage/ResetPasswordPage"),
);
const MagicLinkRoute = lazyPage(
	() => import("@/containers/MagicLinkPage/MagicLinkPage"),
);
const MagicLinkVerifyRoute = lazyPage(
	() => import("@/containers/MagicLinkVerifyPage/MagicLinkVerifyPage"),
);
const TwoFactorRoute = lazyPage(
	() => import("@/containers/TwoFactorPage/TwoFactorPage"),
);
const PasskeyPromptRoute = lazyPage(
	() => import("@/containers/PasskeyPromptPage/PasskeyPromptPage"),
);
const AcceptInvitationRoute = lazyPage(
	() => import("@/containers/AcceptInvitationPage/AcceptInvitationPage"),
);
const EmailChangeConfirmRoute = lazyPage(
	() => import("@/containers/EmailChangeConfirmPage/EmailChangeConfirmPage"),
);
const EmailChangeRevertRoute = lazyPage(
	() => import("@/containers/EmailChangeRevertPage/EmailChangeRevertPage"),
);
const ShareRoute = lazyPage(
	() => import("@/containers/MediaSharePage/MediaSharePage"),
);
const HomeRoute = lazyPage(() => import("@/containers/HomePage/HomePage"));
const AgentRoute = lazyPage(() => import("@/containers/AgentPage/AgentPage"));
const AgentHistoryRoute = lazyPage(
	() => import("@/containers/AgentHistoryPage/AgentHistoryPage"),
);
const AgentConversationRoute = lazyPage(
	() => import("@/containers/AgentConversationPage/AgentConversationPage"),
);
const AgentRoutinesRoute = lazyPage(
	() => import("@/containers/AgentRoutinesPage/AgentRoutinesPage"),
);
const AgentMemoriesRoute = lazyPage(
	() => import("@/containers/AgentMemoriesPage/AgentMemoriesPage"),
);
const MediaListRoute = lazyPage(
	() => import("@/containers/MediaPage/MediaPage"),
);
const UsersListRoute = lazyPage(
	() => import("@/containers/UsersPage/UsersPage"),
);
const RolesListRoute = lazyPage(
	() => import("@/containers/RolesPage/RolesPage"),
);
const SystemIndexRoute = lazyPage(
	() => import("@/containers/SystemRedirectPage/SystemRedirectPage"),
);
const SystemDiagnosticsRoute = lazyPage(
	() => import("@/containers/SystemDiagnosticsPage/SystemDiagnosticsPage"),
);
const SystemOperationsRoute = lazyPage(
	() => import("@/containers/SystemOperationsPage/SystemOperationsPage"),
);
const SystemAiUsageRoute = lazyPage(
	() => import("@/containers/SystemAiUsagePage/SystemAiUsagePage"),
);
const SystemIntegrationsRoute = lazyPage(
	() => import("@/containers/SystemIntegrationsPage/SystemIntegrationsPage"),
);
const SystemDeploysRoute = lazyPage(
	() => import("@/containers/SystemDeploysPage/SystemDeploysPage"),
);
const SystemJobsRoute = lazyPage(
	() => import("@/containers/SystemJobsPage/SystemJobsPage"),
);
const SystemNotificationsRoute = lazyPage(
	() => import("@/containers/SystemNotificationsPage/SystemNotificationsPage"),
);
const SystemTranslationsRoute = lazyPage(
	() => import("@/containers/SystemTranslationsPage/SystemTranslationsPage"),
);
const NotificationsRoute = lazyPage(
	() => import("@/containers/NotificationsPage/NotificationsPage"),
);
const EmailListRoute = lazyPage(
	() => import("@/containers/EmailsPage/EmailsPage"),
);
const RequestsListRoute = lazyPage(
	() => import("@/containers/RequestsPage/RequestsPage"),
);
const ReviewOverviewRoute = lazyPage(
	() => import("@/containers/ReviewOverviewPage/ReviewOverviewPage"),
);
const AccountRoute = lazyPage(
	() => import("@/containers/AccountPage/AccountPage"),
);
const OAuthConsentRoute = lazyPage(
	() => import("@/containers/OAuthConsentPage/OAuthConsentPage"),
);
const CollectionsDocumentsListRoute = lazyPage(async () => {
	const [page] = await Promise.all([
		import("@/containers/DocumentsPage/DocumentsPage"),
		preloadDocumentListSlots(),
	]);
	return page;
});
const CollectionDocumentPageBuilderRoute = lazyPage(async () => {
	const [page] = await Promise.all([
		import("@/containers/DocumentEditorPage/DocumentEditorPage"),
		preloadDocumentSlots(),
	]);
	return page;
});
const CollectionsDocumentsHistoryRoute = lazyPage(
	() => import("@/containers/DocumentHistoryPage/DocumentHistoryPage"),
);
const RequestRoute = lazyPage(
	() => import("@/containers/RequestPage/RequestPage"),
);
const RequestProposalRoute = lazyPage(async () => {
	const [page] = await Promise.all([
		import("@/containers/RequestContentPage/RequestContentPage"),
		preloadDocumentSlots(),
	]);
	return page;
});

/**
 * Preloads route code. Routes can also prefetch data through their own `preload` using page query
 * options.
 */
const preloadRoutes =
	(...routes: LazyRoute[]) =>
	() => {
		void Promise.all(routes.map((route) => route.preload()));
	};

const preloadRequestRoute =
	(route: LazyRoute) =>
	({ params }: RoutePreloadFuncArgs) => {
		void route.preload();

		const id = Number(params.requestId) || undefined;
		if (id === undefined) return;

		const queryClient = useQueryClient();
		void queryClient.prefetchQuery(requestQueryOptions(id));
	};

const extensionRoute = (
	route: (typeof extensionRoutes)[number],
): RouteDefinition => ({
	path: route.path.slice("/admin".length),
	component: () => {
		//* the navigation label names the page until the page sets a title of its own
		usePageTitle(() =>
			helpers.getLocaleValue({ value: route.navigation?.label }),
		);
		const page = (
			<AdminExtensionBoundary name={route.key} placement="page">
				<route.component options={route.options} />
			</AdminExtensionBoundary>
		);
		return route.access === "public" || !route.permission ? (
			page
		) : (
			<PermissionGuard permission={route.permission}>{page}</PermissionGuard>
		);
	},
});

/** Preloads route code and data on link intent. */
const AppRouter = createRouter({
	preloadLinks: intentPreload(),
	routes: [
		// Authenticated
		{
			component: AuthenticatedRoutes,
			children: [
				{
					path: "/admin",
					component: NavigationShell,
					children: [
						{
							path: "/",
							component: HomeRoute,
						},
						// Agent
						{
							path: "/agent",
							preload: preloadRoutes(AgentRoute),
							component: agentGuard(AgentRoute),
						},
						{
							path: "/agent/history",
							preload: preloadRoutes(AgentHistoryRoute),
							component: agentGuard(AgentHistoryRoute),
						},
						{
							path: "/agent/chats/:conversationId",
							preload: ({ params, location }) => {
								void AgentConversationRoute.preload();
								//* Skip prefetching chats that have yet to be saved.
								if (location.state) return;

								const queryClient = useQueryClient();
								void queryClient.prefetchQuery(
									conversationQueryOptions(params.conversationId),
								);
								void queryClient.prefetchInfiniteQuery(
									messagesQueryOptions(params.conversationId),
								);
							},
							component: agentGuard(AgentConversationRoute),
						},
						{
							path: "/agent/routines",
							preload: preloadRoutes(AgentRoutinesRoute),
							component: agentGuard(AgentRoutinesRoute, { routines: true }),
						},
						{
							path: "/agent/memories",
							preload: preloadRoutes(AgentMemoriesRoute),
							component: agentGuard(AgentMemoriesRoute, { chat: true }),
						},
						{
							path: "/components",
							component: ComponentsRoute,
						},
						{
							path: "/account",
							component: AccountRoute,
						},
						{
							path: "/notifications",
							preload: preloadRoutes(NotificationsRoute),
							component: NotificationsRoute,
						},
						...extensionRoutes
							.filter((route) => route.shell === "navigation")
							.map(extensionRoute),
						// Collections
						{
							path: "/collections/:collectionKey",
							preload: preloadRoutes(CollectionsDocumentsListRoute),
							component: () => (
								<CollectionGuard>
									<CollectionsDocumentsListRoute />
								</CollectionGuard>
							),
						},
						// Page builder
						{
							path: "/collections/:collectionKey/latest/create",
							preload: preloadRoutes(CollectionDocumentPageBuilderRoute),
							component: () => (
								<CollectionGuard>
									<CollectionDocumentPageBuilderRoute
										mode="create"
										version="latest"
									/>
								</CollectionGuard>
							),
						},
						{
							path: "/collections/:collectionKey/:versionType/:documentId/:versionId?",
							preload: ({ params }) => {
								void CollectionDocumentPageBuilderRoute.preload();

								const options = documentQueryOptions({
									collectionKey: params.collectionKey || "",
									documentId: params.documentId
										? Number.parseInt(params.documentId, 10)
										: undefined,
									version: params.versionType || "latest",
									versionId: params.versionId
										? Number.parseInt(params.versionId, 10)
										: undefined,
								});
								if (options.enabled === false) return;

								const queryClient = useQueryClient();
								void queryClient.prefetchQuery(options);
							},
							component: () => (
								<CollectionGuard>
									<CollectionDocumentPageBuilderRoute mode="edit" />
								</CollectionGuard>
							),
						},
						{
							path: "/collections/:collectionKey/:documentId/history",
							preload: preloadRoutes(CollectionsDocumentsHistoryRoute),
							component: () => (
								<CollectionGuard>
									<CollectionsDocumentsHistoryRoute />
								</CollectionGuard>
							),
						},
						// Media
						{
							path: "/media",
							preload: preloadRoutes(MediaListRoute),
							component: () => (
								<PermissionGuard permission={Permissions.MediaRead}>
									<MediaListRoute />
								</PermissionGuard>
							),
						},
						{
							path: "/media/:folderId",
							preload: preloadRoutes(MediaListRoute),
							component: () => (
								<PermissionGuard permission={Permissions.MediaRead}>
									<MediaListRoute />
								</PermissionGuard>
							),
						},
						// Users
						{
							path: "/users",
							preload: preloadRoutes(UsersListRoute),
							component: () => (
								<PermissionGuard permission={Permissions.UsersRead}>
									<UsersListRoute />
								</PermissionGuard>
							),
						},
						// Roles
						{
							path: "/roles",
							preload: preloadRoutes(RolesListRoute),
							component: () => (
								<PermissionGuard permission={Permissions.RolesRead}>
									<RolesListRoute />
								</PermissionGuard>
							),
						},
						// Emails
						{
							path: "/emails",
							preload: preloadRoutes(EmailListRoute),
							component: () => (
								<PermissionGuard permission={Permissions.EmailsRead}>
									<EmailListRoute />
								</PermissionGuard>
							),
						},
						{
							path: "/review",
							preload: preloadRoutes(ReviewOverviewRoute),
							component: () => <ReviewOverviewRoute />,
						},
						{
							path: "/requests",
							preload: preloadRoutes(RequestsListRoute),
							component: () => <RequestsListRoute />,
						},
						{
							path: "/requests/:requestId",
							preload: preloadRequestRoute(RequestRoute),
							component: () => <RequestRoute />,
						},
						{
							path: "/requests/:requestId/content/:collectionKey/:documentId",
							preload: preloadRequestRoute(RequestProposalRoute),
							component: () => <RequestProposalRoute />,
						},
						// System
						{
							path: "/system",
							preload: preloadRoutes(SystemIndexRoute),
							component: () => <SystemIndexRoute />,
						},
						{
							path: "/system/diagnostics",
							preload: preloadRoutes(SystemDiagnosticsRoute),
							component: () => (
								<PermissionGuard permission={Permissions.SettingsRead}>
									<SystemDiagnosticsRoute />
								</PermissionGuard>
							),
						},
						{
							path: "/system/operations",
							preload: preloadRoutes(SystemOperationsRoute),
							component: () => (
								<PermissionGuard permission={Permissions.SettingsRead}>
									<SystemOperationsRoute />
								</PermissionGuard>
							),
						},
						{
							path: "/system/ai-usage",
							preload: preloadRoutes(SystemAiUsageRoute),
							component: () => (
								<ConditionGuard
									condition={() => siteStore.get.hasAnyAiFeatureEnabled()}
									redirect={() =>
										userStore.get.hasPermission([Permissions.SettingsRead]).all
											? "/admin/system/diagnostics"
											: "/admin"
									}
								>
									<PermissionGuard permission={Permissions.SettingsRead}>
										<SystemAiUsageRoute />
									</PermissionGuard>
								</ConditionGuard>
							),
						},
						{
							path: "/system/notifications",
							preload: preloadRoutes(SystemNotificationsRoute),
							component: () => (
								<PermissionGuard permission={Permissions.SettingsRead}>
									<SystemNotificationsRoute />
								</PermissionGuard>
							),
						},
						{
							path: "/system/translations",
							preload: preloadRoutes(SystemTranslationsRoute),
							component: () => (
								<PermissionGuard permission={Permissions.SettingsRead}>
									<SystemTranslationsRoute />
								</PermissionGuard>
							),
						},
						{
							path: "/system/deploys",
							preload: preloadRoutes(SystemDeploysRoute),
							component: () => (
								<PermissionGuard permission={getDeploysViewRequirement()}>
									<SystemDeploysRoute />
								</PermissionGuard>
							),
						},
						{
							path: "/system/jobs",
							preload: preloadRoutes(SystemJobsRoute),
							component: () => (
								<PermissionGuard permission={Permissions.JobsRead}>
									<SystemJobsRoute />
								</PermissionGuard>
							),
						},
						{
							path: "/system/integrations",
							preload: preloadRoutes(SystemIntegrationsRoute),
							component: () => (
								<PermissionSomeGuard
									permission={[
										Permissions.IntegrationsRead,
										Permissions.ConnectionUpdate,
									]}
								>
									<SystemIntegrationsRoute />
								</PermissionSomeGuard>
							),
						},
					],
				},
				// Authenticated OAuth
				{
					path: "/admin",
					component: OAuthRoutes,
					children: [
						{
							path: "/oauth/consent/:requestId",
							preload: preloadRoutes(OAuthConsentRoute),
							component: OAuthConsentRoute,
						},
					],
				},
				{
					path: "/admin",
					component: BareShell,
					children: extensionRoutes
						.filter(
							(route) =>
								route.shell === "none" && route.access === "authenticated",
						)
						.map(extensionRoute),
				},
			],
		},
		// Public extensions work both with and without a session.
		{
			path: "/admin",
			component: BareShell,
			children: extensionRoutes
				.filter((route) => route.shell === "none" && route.access === "public")
				.map(extensionRoute),
		},
		// Non authenticated
		{
			path: "/admin",
			component: AuthRoutes,
			children: [
				{
					path: "/login",
					component: LoginRoute,
				},
				{
					path: "/magic-link",
					component: MagicLinkRoute,
				},
				{
					path: "/magic-link/verify",
					component: MagicLinkVerifyRoute,
				},
				{
					path: "/setup",
					component: SetupRoute,
				},
				{
					path: "/forgot-password",
					component: ForgotPasswordRoute,
				},
				{
					path: "/reset-password",
					component: ResetPasswordRoute,
				},
				{
					path: "/accept-invitation",
					component: AcceptInvitationRoute,
				},
			],
		},
		{
			path: "/admin",
			component: PublicRoutes,
			children: [
				{
					path: "/email-change/confirm",
					component: EmailChangeConfirmRoute,
				},
				{
					path: "/email-change/revert",
					component: EmailChangeRevertRoute,
				},
				{
					path: "/two-factor",
					component: TwoFactorRoute,
				},
				{
					path: "/passkey",
					component: PasskeyPromptRoute,
				},
				{
					path: "/share/:token",
					component: ShareRoute,
				},
			],
		},
	],
});

export default AppRouter;
