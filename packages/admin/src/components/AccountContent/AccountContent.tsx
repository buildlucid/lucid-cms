import { useLocation, useNavigate } from "@solidjs/router";
import type { User } from "@types";
import { TbOutlinePencil } from "solid-icons/tb";
import {
	type Component,
	createEffect,
	createMemo,
	createSignal,
	For,
	Show,
	untrack,
} from "solid-js";
import ActionMenu from "@/components/ActionMenu/ActionMenu";
import { AppearancePreference } from "@/components/AppearancePreference/AppearancePreference";
import AuthProviderRow from "@/components/AuthProviderRow/AuthProviderRow";
import Button from "@/components/Button/Button";
import CreateUpdateProfilePictureDrawer from "@/components/CreateUpdateProfilePictureDrawer/CreateUpdateProfilePictureDrawer";
import DetailsList from "@/components/DetailsList/DetailsList";
import InfoRow from "@/components/InfoRow/InfoRow";
import Modal from "@/components/Modal/Modal";
import NotificationPreferences from "@/components/NotificationPreferences/NotificationPreferences";
import { OAuthConnectionsList } from "@/components/OAuthConnectionsList/OAuthConnectionsList";
import PasskeySettings from "@/components/PasskeySettings/PasskeySettings";
import PendingEmailChangeNotice from "@/components/PendingEmailChangeNotice/PendingEmailChangeNotice";
import Select from "@/components/Select/Select";
import Switch from "@/components/Switch/Switch";
import Tooltip from "@/components/Tooltip/Tooltip";
import TwoFactorSettings from "@/components/TwoFactorSettings/TwoFactorSettings";
import UpdateAccountDetailsModal from "@/components/UpdateAccountDetailsModal/UpdateAccountDetailsModal";
import UpdatePasswordModal from "@/components/UpdatePasswordModal/UpdatePasswordModal";
import UserDisplay from "@/components/UserDisplay/UserDisplay";
import { UserIntegrationsList } from "@/components/UserIntegrationsList/UserIntegrationsList";
import constants from "@/constants";
import api from "@/services/api";
import { refreshTokenReq } from "@/services/api/auth/useRefreshToken";
import siteStore from "@/store/siteStore/siteStore";
import userPreferencesStore from "@/store/userPreferencesStore/userPreferencesStore";
import userStore from "@/store/userStore/userStore";
import T, { getLocale, localesConfig, setLocale } from "@/translations";
import helpers from "@/utils/helpers";
import spawnToast from "@/utils/spawn-toast";

/** The signed-in user's account page: profile, security, developer access, preferences and email notifications. */
export const AccountContent: Component = () => {
	// ----------------------------------------
	// State & Hooks
	const location = useLocation();
	const navigate = useNavigate();
	const [linkingProviderKey, setLinkingProviderKey] = createSignal<string>();
	const [unlinkingProviderKey, setUnlinkingProviderKey] =
		createSignal<string>();
	const [passwordModalOpen, setPasswordModalOpen] = createSignal(false);
	const [accountDetailsModalOpen, setAccountDetailsModalOpen] =
		createSignal(false);
	const [revokeSessionsModalOpen, setRevokeSessionsModalOpen] =
		createSignal(false);
	const [profilePicturePanelOpen, setProfilePicturePanelOpen] =
		createSignal(false);
	const [removeProfilePictureOpen, setRemoveProfilePictureOpen] =
		createSignal(false);
	const [createIntegrationOpen, setCreateIntegrationOpen] = createSignal(false);
	const [refreshingSession, setRefreshingSession] = createSignal(false);

	// ----------------------------------------
	// Queries
	const providers = api.auth.useGetProviders({
		queryParams: {},
	});

	// ----------------------------------------
	// Mutations
	const initiateProvider = api.auth.useInitiateProvider();
	const logout = api.auth.useLogout();
	const forgotPassword = api.account.useForgotPassword({
		onSuccess: () => {
			logout.action.mutate({});
		},
	});
	const unlinkAuthProvider = api.account.useUnlinkAuthProvider({
		onMutate: (params) => {
			setUnlinkingProviderKey(params.providerKey);
		},
		onSuccess: () => {
			setUnlinkingProviderKey(undefined);
		},
		onError: () => {
			setUnlinkingProviderKey(undefined);
		},
	});
	const revokeRefreshTokens = api.account.useRevokeRefreshTokens({
		onSuccess: () => {
			setRevokeSessionsModalOpen(false);
		},
	});
	const cancelEmailChange = api.account.useCancelEmailChange();
	const deleteProfilePicture = api.account.useDeleteProfilePicture({
		onSuccess: () => {
			setRemoveProfilePictureOpen(false);
		},
	});

	// ----------------------------------------
	// Memos
	const user = createMemo(() => userStore.get.user);
	const providersList = createMemo(() => providers.data?.data.providers ?? []);
	const passwordAuthEnabled = createMemo(
		() => providers.data?.data.disablePassword === false,
	);
	const magicLinkEnabled = createMemo(
		() => providers.data?.data.magicLink === true,
	);
	const userHasPassword = createMemo(() => user()?.hasPassword === true);
	const passkeysEnabled = createMemo(
		() => providers.data?.data.passkeys === true,
	);
	//* two-factor authentication only covers password and magic link logins
	const twoFactorAvailable = createMemo(
		() =>
			providers.data?.data.twoFactor === true &&
			(passwordAuthEnabled() || magicLinkEnabled()),
	);
	const linkedProvidersCount = createMemo(
		() => user()?.authProviders?.length ?? 0,
	);
	//* links to providers that have since been turned off can't log anyone in
	const usableProviderLinks = createMemo(
		() =>
			(user()?.authProviders ?? []).filter((link) =>
				providersList().some((provider) => provider.key === link.providerKey),
			).length,
	);
	//* the last passkey stays when it's the only way in, or the only way to meet a two-factor requirement
	const keepLastPasskey = createMemo(() => {
		if (
			!passwordAuthEnabled() &&
			!magicLinkEnabled() &&
			usableProviderLinks() === 0
		) {
			return "login";
		}
		if (
			user()?.twoFactor?.required === true &&
			user()?.twoFactor?.enabled !== true
		) {
			return "two-factor";
		}
		return undefined;
	});
	const setPasswordResetLoading = createMemo(
		() =>
			refreshingSession() ||
			forgotPassword.action.isPending ||
			logout.action.isPending,
	);
	const linkedProvidersByKey = createMemo(() => {
		const authProviders = user()?.authProviders ?? [];
		return authProviders.reduce<
			Record<string, NonNullable<User["authProviders"]>[number]>
		>((map, provider) => {
			if (provider) {
				map[provider.providerKey] = provider;
			}
			return map;
		}, {});
	});
	const profilePictureLabel = createMemo(() =>
		user()?.profilePicture
			? T()("account.profile.picture.update")
			: T()("account.profile.picture.set"),
	);

	// ----------------------------------------
	// Functions
	const sendPasswordReset = async () => {
		if (setPasswordResetLoading()) return;
		const email = user()?.email;
		if (!email) {
			spawnToast({
				title: T()("errors.generic.title"),
				message: T()("errors.generic.message"),
				status: "error",
			});
			return;
		}
		//* a fresh session lets the reset request skip its captcha
		setRefreshingSession(true);
		try {
			await refreshTokenReq();
			forgotPassword.action.mutate({ email });
		} finally {
			setRefreshingSession(false);
		}
	};
	const unlinkProvider = (providerKey: string) => {
		if (unlinkAuthProvider.action.isPending) return;
		const isLastLinkedProvider = linkedProvidersCount() <= 1;
		//* with magic link login on, users can still log in by email
		if (isLastLinkedProvider && !magicLinkEnabled()) {
			if (!passwordAuthEnabled()) {
				spawnToast({
					title: T()("toasts.common.auth.provider.last.unlink.blocked.title"),
					message: T()(
						"toasts.common.auth.provider.last.unlink.password.disabled.message",
					),
					status: "error",
				});
				return;
			}
			if (!userHasPassword()) {
				spawnToast({
					title: T()("toasts.common.auth.provider.last.unlink.blocked.title"),
					message: T()(
						"toasts.common.auth.provider.last.unlink.no.password.message",
					),
					status: "error",
				});
				return;
			}
		}
		unlinkAuthProvider.action.mutate({ providerKey });
	};
	const linkProvider = (providerKey: string) => {
		if (initiateProvider.action.isPending) return;
		setLinkingProviderKey(providerKey);
		initiateProvider.action.mutate({
			providerKey,
			body: {
				actionType: "authenticated-link",
				redirectPath: `${location.pathname}${location.search}${location.hash}`,
			},
		});
	};

	// ----------------------------------------
	// Effects
	createEffect(
		() => initiateProvider.action.isPending,
		(pending) => {
			if (!pending) {
				setLinkingProviderKey(undefined);
			}
		},
	);

	createEffect(
		() => [location.search, location.pathname] as const,
		([search, pathname]) => {
			if (!search) {
				return;
			}

			const urlParams = new URLSearchParams(search);
			const errorName = urlParams.get(constants.errorQueryParams.errorName);
			const errorMessage = urlParams.get(
				constants.errorQueryParams.errorMessage,
			);
			const hasError = errorName !== null || errorMessage !== null;

			if (!hasError) {
				return;
			}

			untrack(() => {
				spawnToast({
					title: errorName ?? T()("errors.generic.title"),
					message: errorMessage ?? T()("errors.generic.message"),
					status: "error",
				});
			});

			urlParams.delete(constants.errorQueryParams.errorName);
			urlParams.delete(constants.errorQueryParams.errorMessage);

			navigate(
				`${pathname}${urlParams.size > 0 ? `?${urlParams.toString()}` : ""}`,
			);
		},
	);

	// ----------------------------------------
	// Render
	return (
		<div class="flex-1 h-full p-4 md:p-6">
			{/* Profile */}
			<InfoRow.Root
				title={T()("account.profile.title")}
				description={T()("account.profile.description")}
			>
				<InfoRow.Content padding="none">
					<div class="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
						<div class="flex min-w-0 items-center gap-4">
							<div class="relative shrink-0">
								<UserDisplay
									variant="icon"
									size="lg"
									user={{
										username: user()?.username,
										email: user()?.email,
										firstName: user()?.firstName,
										lastName: user()?.lastName,
										profilePicture: user()?.profilePicture,
									}}
								/>
								{/* covers the avatar, with an edit badge on its corner */}
								<Tooltip
									type="button"
									class="group absolute inset-0 rounded-full focus-ring"
									content={profilePictureLabel()}
									aria-label={profilePictureLabel()}
									onClick={() => setProfilePicturePanelOpen(true)}
								>
									<span class="absolute -right-0.5 -bottom-0.5 flex size-6 items-center justify-center rounded-full border border-border bg-card text-icon transition-colors group-hover:text-title">
										<TbOutlinePencil class="size-3" />
									</span>
								</Tooltip>
							</div>
							<div class="min-w-0">
								<p class="truncate text-sm font-medium text-title">
									{helpers.formatUserName(user(), "name")}
								</p>
								<p class="truncate text-sm">{user()?.email}</p>
							</div>
						</div>
						<div class="flex shrink-0 items-center gap-1">
							<Button
								variant="outline"
								size="sm"
								type="button"
								onClick={() => setAccountDetailsModalOpen(true)}
							>
								{T()("account.details.edit.action")}
							</Button>
							<ActionMenu
								variant="ghost"
								size="md"
								actions={[
									{
										type: "button",
										label: profilePictureLabel(),
										icon: "image",
										onClick: () => setProfilePicturePanelOpen(true),
										sortOrder: 0,
									},
									{
										type: "button",
										label: T()("account.profile.picture.remove"),
										icon: "trash",
										onClick: () => setRemoveProfilePictureOpen(true),
										show: Boolean(user()?.profilePicture),
										sortOrder: 80,
										variant: "danger",
									},
								]}
							/>
						</div>
					</div>
					<div class="border-t border-border px-5 py-4">
						<DetailsList
							layout="columns"
							variant="plain"
							items={[
								{
									label: T()("common.first.name"),
									value: user()?.firstName || T()("common.not.set"),
								},
								{
									label: T()("common.last.name"),
									value: user()?.lastName || T()("common.not.set"),
								},
								{
									label: T()("common.username"),
									value: user()?.username || T()("common.not.set"),
									wrap: true,
								},
								{
									label: T()("common.email"),
									value: user()?.email || T()("common.not.set"),
									wrap: true,
								},
							]}
						/>
						<Show when={user()?.pendingEmailChange}>
							{(pendingEmailChange) => (
								<div class="mt-4">
									<PendingEmailChangeNotice
										email={pendingEmailChange().email}
										isLoading={cancelEmailChange.action.isPending}
										onCancel={() => cancelEmailChange.action.mutate({})}
									/>
								</div>
							)}
						</Show>
					</div>
				</InfoRow.Content>
			</InfoRow.Root>

			{/* Security */}
			<InfoRow.Root
				title={T()("common.security")}
				description={T()("account.security.description")}
			>
				<InfoRow.Content padding="none">
					<ul class="divide-y divide-border">
						<Show when={passwordAuthEnabled() && userHasPassword()}>
							<InfoRow.Item
								title={T()("common.password")}
								description={T()("account.password.description")}
								actions={
									<Button
										variant="outline"
										size="sm"
										type="button"
										onClick={() => setPasswordModalOpen(true)}
									>
										{T()("account.password.change.action")}
									</Button>
								}
							/>
						</Show>
						<Show when={passwordAuthEnabled() && !userHasPassword()}>
							<InfoRow.Item
								title={T()("common.password")}
								description={T()("account.password.set.description")}
								actions={
									<Button
										variant="outline"
										size="sm"
										type="button"
										loading={setPasswordResetLoading()}
										onClick={sendPasswordReset}
									>
										{T()("account.password.reset.send.and.logout")}
									</Button>
								}
							/>
						</Show>
						<Show when={passkeysEnabled()}>
							<PasskeySettings
								passkeys={user()?.passkeys ?? []}
								keepLast={keepLastPasskey()}
							/>
						</Show>
						<Show when={twoFactorAvailable()}>
							<TwoFactorSettings
								twoFactor={user()?.twoFactor}
								hasPasskeys={
									passkeysEnabled() && (user()?.passkeys?.length ?? 0) > 0
								}
							/>
						</Show>
						<Show when={providersList().length > 0}>
							<InfoRow.Item
								title={T()("account.auth.providers.title")}
								description={T()("account.auth.providers.description")}
							>
								<ul class="flex flex-col gap-3">
									<For each={providersList()}>
										{(provider) => {
											const linkedProvider = () =>
												linkedProvidersByKey()[provider.key];

											return (
												<li>
													<AuthProviderRow
														provider={provider}
														linkedProvider={linkedProvider()}
														onUnlink={
															linkedProvider()
																? () => unlinkProvider(provider.key)
																: undefined
														}
														onLink={
															!linkedProvider()
																? () => linkProvider(provider.key)
																: undefined
														}
														isLoading={
															(linkingProviderKey() === provider.key &&
																initiateProvider.action.isPending) ||
															(unlinkingProviderKey() === provider.key &&
																unlinkAuthProvider.action.isPending)
														}
													/>
												</li>
											);
										}}
									</For>
								</ul>
							</InfoRow.Item>
						</Show>
						<InfoRow.Item
							title={T()("account.sessions.title")}
							description={T()("account.sessions.description")}
							actions={
								<Button
									variant="outline"
									size="sm"
									type="button"
									onClick={() => setRevokeSessionsModalOpen(true)}
								>
									{T()("common.logout.everywhere")}
								</Button>
							}
						/>
					</ul>
				</InfoRow.Content>
			</InfoRow.Root>

			{/* Developer Access */}
			<InfoRow.Root
				title={T()("account.developer.access.title")}
				description={T()("account.developer.access.description")}
			>
				<InfoRow.Content padding="none">
					<ul class="divide-y divide-border">
						<InfoRow.Item
							title={T()("oauth.connections.manage.title")}
							description={T()("oauth.connections.manage.description")}
						>
							<OAuthConnectionsList
								owner={{ type: "account" }}
								canUpdate={true}
								canRevoke={true}
							/>
						</InfoRow.Item>
						<InfoRow.Item
							title={T()("user.integrations.manage.title")}
							description={T()("user.integrations.manage.description")}
							actions={
								<Button
									type="button"
									variant="outline"
									size="sm"
									onClick={() => setCreateIntegrationOpen(true)}
								>
									{T()("integrations.create.action")}
								</Button>
							}
						>
							<UserIntegrationsList
								services={api.account.integrations}
								canUpdate={true}
								canDelete={true}
								canRegenerate={true}
								openCreate={createIntegrationOpen()}
								setOpenCreate={setCreateIntegrationOpen}
							/>
						</InfoRow.Item>
					</ul>
				</InfoRow.Content>
			</InfoRow.Root>

			{/* Preferences */}
			<InfoRow.Root
				title={T()("account.preferences.title")}
				description={T()("account.preferences.description")}
			>
				<InfoRow.Content padding="none">
					<ul class="divide-y divide-border">
						<InfoRow.Item
							title={T()("settings.interface.cms.appearance.title")}
							description={T()("settings.interface.cms.appearance.description")}
							actions={<AppearancePreference class="w-full md:w-44" />}
						/>
						<InfoRow.Item
							title={T()("settings.interface.cms.locale.title")}
							description={T()("settings.interface.cms.locale.description")}
							actions={
								<Select
									id="cms-locale"
									name="cms-locale"
									size="sm"
									class="w-full md:w-44"
									aria-label={T()("settings.interface.cms.locale.title")}
									value={getLocale()}
									options={localesConfig.map((locale) => ({
										label: locale.label || locale.code,
										value: locale.code,
									}))}
									onChange={(value) => {
										if (typeof value !== "string") return;
										setLocale(value);
										userPreferencesStore.setInterfaceLocale(value);
									}}
								/>
							}
						/>
						<Show when={siteStore.get.ai.enabled}>
							<InfoRow.Item
								title={T()("account.preferences.ai.title")}
								description={T()("account.preferences.ai.description")}
								actions={
									<Switch
										id="ai-features"
										name="aiFeatures"
										aria-label={T()("account.preferences.ai.title")}
										value={!userPreferencesStore.getAiHidden()}
										onChange={(shown) =>
											userPreferencesStore.setAiHidden(!shown)
										}
										trueLabel={T()("common.yes")}
										falseLabel={T()("common.no")}
									/>
								}
							/>
						</Show>
					</ul>
				</InfoRow.Content>
			</InfoRow.Root>

			{/* Email Notifications */}
			<InfoRow.Root
				title={T()("account.notifications.email.title")}
				description={T()("account.notifications.email.description")}
			>
				<InfoRow.Content padding="none">
					<NotificationPreferences />
				</InfoRow.Content>
			</InfoRow.Root>

			{/* Panels & Modals */}
			<UpdateAccountDetailsModal
				state={{
					open: accountDetailsModalOpen(),
					setOpen: setAccountDetailsModalOpen,
				}}
				data={{
					firstName: user()?.firstName ?? undefined,
					lastName: user()?.lastName ?? undefined,
					username: user()?.username ?? undefined,
					email: user()?.email ?? undefined,
					pendingEmailChange: user()?.pendingEmailChange,
				}}
				emailChange={{
					isLoading: cancelEmailChange.action.isPending,
					onCancel: () => cancelEmailChange.action.mutate({}),
				}}
			/>
			<Show when={passwordAuthEnabled() && userHasPassword()}>
				<UpdatePasswordModal
					state={{
						open: passwordModalOpen(),
						setOpen: setPasswordModalOpen,
					}}
				/>
			</Show>
			<Modal.Confirm
				open={revokeSessionsModalOpen()}
				onOpenChange={setRevokeSessionsModalOpen}
				title={T()("modals.account.revoke.sessions.title")}
				description={T()("modals.account.revoke.sessions.description")}
				loading={revokeRefreshTokens.action.isPending}
				error={revokeRefreshTokens.errors()?.message}
				onConfirm={() => {
					revokeRefreshTokens.action.mutate({});
				}}
				onCancel={() => {
					setRevokeSessionsModalOpen(false);
					revokeRefreshTokens.reset();
				}}
			/>
			<Modal.Confirm
				open={removeProfilePictureOpen()}
				onOpenChange={setRemoveProfilePictureOpen}
				title={T()("account.profile.picture.clear.confirm.title")}
				description={T()("account.profile.picture.clear.confirm.description")}
				confirmLabel={T()("common.remove")}
				loading={deleteProfilePicture.action.isPending}
				error={deleteProfilePicture.errors()?.message}
				onConfirm={() => deleteProfilePicture.action.mutate({})}
				onCancel={() => {
					setRemoveProfilePictureOpen(false);
					deleteProfilePicture.reset();
				}}
			/>
			<CreateUpdateProfilePictureDrawer
				state={{
					open: profilePicturePanelOpen(),
					setOpen: setProfilePicturePanelOpen,
					media: user()?.profilePicture ?? null,
				}}
			/>
		</div>
	);
};
