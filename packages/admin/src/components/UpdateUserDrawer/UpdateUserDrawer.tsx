import type { User } from "@types";
import {
	TbOutlineFingerprint,
	TbOutlineFingerprintOff,
	TbOutlineShieldLock,
	TbOutlineShieldOff,
} from "solid-icons/tb";
import {
	type Accessor,
	type Component,
	createEffect,
	createMemo,
	createSignal,
	For,
	Show,
} from "solid-js";
import AuthMethodRow from "@/components/AuthMethodRow/AuthMethodRow";
import AuthProviderRow from "@/components/AuthProviderRow/AuthProviderRow";
import Button from "@/components/Button/Button";
import ConfirmActionButton from "@/components/ConfirmActionButton/ConfirmActionButton";
import CreateUpdateProfilePictureDrawer from "@/components/CreateUpdateProfilePictureDrawer/CreateUpdateProfilePictureDrawer";
import DetailsList from "@/components/DetailsList/DetailsList";
import Drawer from "@/components/Drawer/Drawer";
import ErrorMessage from "@/components/ErrorMessage/ErrorMessage";
import { OAuthConnectionsList } from "@/components/OAuthConnectionsList/OAuthConnectionsList";
import ProfilePicturePreviewCard from "@/components/ProfilePicturePreviewCard/ProfilePicturePreviewCard";
import RadioCards from "@/components/RadioCards/RadioCards";
import type { SelectMultipleOption } from "@/components/SelectMultiple/SelectMultiple";
import SelectMultiple from "@/components/SelectMultiple/SelectMultiple";
import { UserIntegrationsList } from "@/components/UserIntegrationsList/UserIntegrationsList";
import { Permissions } from "@/constants/permissions";
import api from "@/services/api";
import userStore from "@/store/userStore/userStore";
import T from "@/translations";
import dateHelpers from "@/utils/date-helpers";
import { getBodyError } from "@/utils/error-helpers";
import helpers from "@/utils/helpers";

const UpdateUserDrawer: Component<{
	id: Accessor<number | undefined>;
	state: {
		open: boolean;
		setOpen: (_state: boolean) => void;
	};
}> = (props) => {
	// ------------------------------
	// State & Hooks
	const [getSelectedRoles, setSelectedRoles] = createSignal<
		SelectMultipleOption[]
	>([]);
	const [getIsSuperAdmin, setIsSuperAdmin] = createSignal(false);
	const [getIsLocked, setIsLocked] = createSignal(false);
	const [getUnlinkingProviderKey, setUnlinkingProviderKey] =
		createSignal<string>();
	const [profilePicturePanelOpen, setProfilePicturePanelOpen] =
		createSignal(false);
	const [activeTab, setActiveTab] = createSignal<
		| "options"
		| "details"
		| "auth"
		| "oauth_connections"
		| "integrations"
		| "meta"
	>("options");

	// ---------------------------------
	// Queries
	const roles = api.roles.useGetMultiple({
		queryParams: {
			include: {
				permissions: true,
			},
			perPage: -1,
		},
		enabled: () => props.id() !== undefined,
	});
	const user = api.users.useGetSingle({
		queryParams: {
			location: {
				userId: props.id,
			},
		},
		enabled: () => !!props.id(),
	});
	const providers = api.auth.useGetProviders({
		queryParams: {},
	});

	// ---------------------------------
	// Mutations
	const updateUser = api.users.useUpdateSingle({
		onSuccess: () => {
			props.state.setOpen(false);
		},
	});
	const unlinkAuthProvider = api.users.useUnlinkAuthProvider({
		onMutate: (params) => {
			setUnlinkingProviderKey(params.providerKey);
		},
	});
	const deleteProfilePicture = api.users.useDeleteProfilePicture();
	const resetTwoFactor = api.users.useResetTwoFactor();
	const resetPasskeys = api.users.useResetPasskeys();

	// ---------------------------------
	// Memos
	const isLoading = createMemo(() => {
		return user.isLoading || roles.isLoading || providers.isLoading;
	});
	const isError = createMemo(() => {
		return user.isError || roles.isError || providers.isError;
	});
	const roleOptions = createMemo(() => {
		return (
			roles.data?.data.map((role) => ({
				value: role.id,
				label: role.name,
				locked: !userStore.get.canGrant(
					role.permissions?.map((entry) => entry.permission) ?? [],
				),
			})) ?? []
		);
	});
	const providersList = createMemo(() =>
		userStore.get.user?.superAdmin
			? (providers.data?.data.providers ?? [])
			: [],
	);
	const showTwoFactor = createMemo(
		() =>
			providers.data?.data.twoFactor === true &&
			user.data?.data.twoFactor !== undefined,
	);
	const showPasskeys = createMemo(
		() =>
			providers.data?.data.passkeys === true &&
			user.data?.data.passkeys !== undefined,
	);
	const canManage = createMemo(
		() =>
			user.data?.data.superAdmin !== true ||
			userStore.get.user?.superAdmin === true,
	);
	const linkedProvidersByKey = createMemo(() => {
		const authProviders = user.data?.data.authProviders ?? [];
		return authProviders.reduce(
			(acc, provider) => {
				acc[provider.providerKey] = provider;
				return acc;
			},
			{} as Record<string, NonNullable<User["authProviders"]>[number]>,
		);
	});
	const updateData = createMemo(() => {
		return helpers.updateData(
			{
				roleIds: user.data?.data.roles?.map((role) => role.id),
				superAdmin: user.data?.data.superAdmin,
				isLocked: user.data?.data.isLocked,
			},
			{
				roleIds: getSelectedRoles().map((role) => role.value) as number[],
				superAdmin: getIsSuperAdmin(),
				isLocked: getIsLocked(),
			},
		);
	});
	const userRoles = createMemo(() => {
		return user.data?.data.roles?.map((role) => role.name).join(", ") || "-";
	});
	// ---------------------------------
	// Handlers
	const handleSubmit = () => {
		updateUser.action.mutate({
			id: props.id() as number,
			body: updateData().data,
		});
	};
	const handleReset = () => {
		updateUser.reset();
		deleteProfilePicture.reset();
	};
	const handleClearProfilePicture = () => {
		const userId = props.id();
		if (!userId) return;

		deleteProfilePicture.action.mutate({
			userId,
		});
	};

	// ---------------------------------
	// Effects
	createEffect(
		() =>
			user.isSuccess
				? {
						roles:
							user.data?.data.roles?.map((role) => {
								return {
									value: role.id,
									label: role.name,
								};
							}) || [],
						superAdmin: user.data?.data.superAdmin || false,
						isLocked: user.data?.data.isLocked || false,
					}
				: undefined,
		(loaded) => {
			if (loaded) {
				setSelectedRoles(loaded.roles);
				setIsSuperAdmin(loaded.superAdmin);
				setIsLocked(loaded.isLocked);
			}
		},
	);

	// ---------------------------------
	// Render
	return (
		<>
			<Drawer.Root
				open={props.state.open}
				onOpenChange={props.state.setOpen}
				loading={isLoading()}
				error={isError() ? T()("errors.generic.message") : undefined}
				onReset={handleReset}
			>
				<Drawer.Header>
					<Drawer.Title>{T()("panels.users.update.title")}</Drawer.Title>
				</Drawer.Header>
				<Drawer.Form onSubmit={handleSubmit}>
					<Drawer.Body class="flex flex-col gap-3">
						<ProfilePicturePreviewCard
							user={{
								username: user.data?.data.username,
								firstName: user.data?.data.firstName,
								lastName: user.data?.data.lastName,
								profilePicture: user.data?.data.profilePicture,
							}}
							onEdit={() => setProfilePicturePanelOpen(true)}
							onClear={
								user.data?.data.profilePicture && props.id()
									? handleClearProfilePicture
									: undefined
							}
							clearLoading={deleteProfilePicture.action.isPending}
						/>
						<Drawer.Tabs
							items={[
								{ value: "options", label: T()("common.options") },
								{ value: "details", label: T()("common.details") },
								{
									value: "auth",
									label: T()("users.auth.tab"),
									show:
										showTwoFactor() ||
										showPasskeys() ||
										providersList().length > 0,
								},
								{
									value: "oauth_connections",
									label: T()("oauth.connections.manage.title"),
								},
								{
									value: "integrations",
									label: T()("integrations.manage.title"),
								},
								{ value: "meta", label: T()("common.meta") },
							]}
							value={activeTab()}
							onChange={setActiveTab}
						/>
						<Show when={activeTab() === "options"}>
							<SelectMultiple
								id="roles"
								values={getSelectedRoles()}
								onChange={setSelectedRoles}
								name={"roles"}
								label={T()("common.roles")}
								options={roleOptions()}
								errors={getBodyError("roleIds", updateUser.errors)}
							/>
							<Show when={userStore.get.user?.superAdmin}>
								<RadioCards
									id="superAdmin"
									name="superAdmin"
									label={T()("users.type")}
									columns={2}
									value={getIsSuperAdmin() ? "super-admin" : "standard"}
									onChange={(value) => setIsSuperAdmin(value === "super-admin")}
									options={[
										{
											value: "standard",
											label: T()("common.standard"),
											description: T()("users.type.standard.description"),
										},
										{
											value: "super-admin",
											label: T()("users.super.admin.title"),
											description: T()("users.type.super.admin.description"),
										},
									]}
									errors={getBodyError("superAdmin", updateUser.errors)}
								/>
								<RadioCards
									id="isLocked"
									name="isLocked"
									label={T()("users.status.label")}
									columns={2}
									value={getIsLocked() ? "locked" : "unlocked"}
									onChange={(value) => setIsLocked(value === "locked")}
									options={[
										{
											value: "unlocked",
											label: T()("common.status.unlocked"),
											description: T()("users.status.unlocked.description"),
										},
										{
											value: "locked",
											label: T()("common.status.locked"),
											description: T()("users.status.locked.description"),
										},
									]}
									errors={getBodyError("isLocked", updateUser.errors)}
								/>
							</Show>
						</Show>
						<Show when={activeTab() === "details"}>
							<DetailsList
								layout="columns"
								class="mb-6 last:mb-0"
								items={[
									{
										label: T()("common.username"),
										value: user.data?.data.username || "-",
									},
									{
										label: T()("common.email"),
										value: user.data?.data.email || "-",
									},
									{
										label: T()("common.first.name"),
										value: user.data?.data.firstName || "-",
									},
									{
										label: T()("common.last.name"),
										value: user.data?.data.lastName || "-",
									},
									{
										label: T()("users.type"),
										value: user.data?.data.superAdmin
											? T()("users.super.admin.title")
											: T()("common.standard"),
										show: user.data?.data.superAdmin !== undefined,
									},
									{
										label: T()("common.roles"),
										value: userRoles(),
										show:
											user.data?.data.roles !== undefined &&
											user.data?.data.roles.length > 0,
									},
									{
										label: T()("users.status.locked.label"),
										value: user.data?.data.isLocked
											? T()("common.yes")
											: T()("common.no"),
										show: user.data?.data.isLocked !== undefined,
									},
								]}
							/>
						</Show>
						<Show when={activeTab() === "auth"}>
							<div class="flex flex-col gap-3">
								<Show when={showTwoFactor() && user.data?.data.twoFactor}>
									{(twoFactor) => (
										<AuthMethodRow
											icon={<TbOutlineShieldLock class="size-4.5" />}
											title={T()("account.two.factor.title")}
											detail={
												twoFactor().enabled
													? T()("users.two.factor.enabled.since", {
															date:
																dateHelpers.formatFullDate(
																	twoFactor().enabledAt ?? undefined,
																) ?? "",
														})
													: T()("users.two.factor.disabled")
											}
											action={
												<Show when={twoFactor().enabled && canManage()}>
													<ConfirmActionButton
														variant="danger-ghost"
														size="xs"
														shape="square"
														label={T()("users.two.factor.reset.action")}
														loading={resetTwoFactor.action.isPending}
														onConfirm={() => {
															const userId = props.id();
															if (!userId) return;
															resetTwoFactor.action.mutate({ id: userId });
														}}
													>
														<TbOutlineShieldOff class="size-3.5" />
													</ConfirmActionButton>
												</Show>
											}
										/>
									)}
								</Show>
								<Show when={showPasskeys() && user.data?.data.passkeys}>
									{(passkeys) => (
										<AuthMethodRow
											icon={<TbOutlineFingerprint class="size-4.5" />}
											title={T()("account.passkeys.title")}
											detail={
												passkeys().length > 0
													? T()("users.passkeys.count", {
															count: passkeys().length,
														})
													: T()("users.passkeys.none")
											}
											action={
												<Show when={passkeys().length > 0 && canManage()}>
													<ConfirmActionButton
														variant="danger-ghost"
														size="xs"
														shape="square"
														label={T()("users.passkeys.reset.action")}
														loading={resetPasskeys.action.isPending}
														onConfirm={() => {
															const userId = props.id();
															if (!userId) return;
															resetPasskeys.action.mutate({ id: userId });
														}}
													>
														<TbOutlineFingerprintOff class="size-3.5" />
													</ConfirmActionButton>
												</Show>
											}
										/>
									)}
								</Show>
								<For each={providersList()}>
									{(provider) => (
										<AuthProviderRow
											provider={provider}
											linkedProvider={linkedProvidersByKey()[provider.key]}
											isLoading={
												unlinkAuthProvider.action.isPending &&
												getUnlinkingProviderKey() === provider.key
											}
											onUnlink={() => {
												const userId = props.id();
												if (!userId) return;

												unlinkAuthProvider.action.mutate({
													userId,
													providerKey: provider.key,
												});
											}}
										/>
									)}
								</For>
							</div>
						</Show>
						<Show when={activeTab() === "oauth_connections" && props.id()}>
							{(userId) => (
								<OAuthConnectionsList
									owner={{ type: "user", userId: userId() }}
									canUpdate={
										userStore.get.hasPermission([Permissions.UsersUpdate]).all
									}
									canRevoke={
										userStore.get.hasPermission([Permissions.UsersUpdate]).all
									}
								/>
							)}
						</Show>
						<Show when={activeTab() === "integrations" && props.id()}>
							{(userId) => (
								<UserIntegrationsList
									services={api.users.integrations(userId)}
									canUpdate={
										userStore.get.hasPermission([Permissions.UsersUpdate])
											.all && canManage()
									}
									canDelete={
										userStore.get.hasPermission([Permissions.UsersUpdate])
											.all && canManage()
									}
									//* a new key acts as its owner, so only super admins can get one
									canRegenerate={userStore.get.user?.superAdmin === true}
								/>
							)}
						</Show>
						<Show when={activeTab() === "meta"}>
							<DetailsList
								layout="columns"
								class="mb-6 last:mb-0"
								items={[
									{
										label: T()("common.created.at"),
										value: user.data?.data.createdAt
											? dateHelpers.formatDate(user.data?.data.createdAt)
											: "-",
									},
									{
										label: T()("common.updated.at"),
										value: user.data?.data.updatedAt
											? dateHelpers.formatDate(user.data?.data.updatedAt)
											: "-",
									},
								]}
							/>
						</Show>
					</Drawer.Body>
					<Drawer.Footer>
						<ErrorMessage
							theme="basic"
							message={updateUser.errors()?.message}
						/>
						<Drawer.Actions>
							<Button
								size="md"
								variant="outline"
								onClick={() => props.state.setOpen(false)}
							>
								{T()("common.close")}
							</Button>
							<Button
								type="submit"
								variant="primary"
								size="md"
								loading={updateUser.action.isPending}
								disabled={!updateData().changed}
							>
								{T()("common.update")}
							</Button>
						</Drawer.Actions>
					</Drawer.Footer>
				</Drawer.Form>
			</Drawer.Root>
			<Show when={props.id()}>
				{(targetUserId) => (
					<CreateUpdateProfilePictureDrawer
						state={{
							open: profilePicturePanelOpen(),
							setOpen: setProfilePicturePanelOpen,
							media: user.data?.data.profilePicture ?? null,
							userId: targetUserId(),
						}}
					/>
				)}
			</Show>
		</>
	);
};

export default UpdateUserDrawer;
