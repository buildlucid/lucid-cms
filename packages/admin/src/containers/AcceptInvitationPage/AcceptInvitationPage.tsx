import { browserSupportsWebAuthn } from "@simplewebauthn/browser";
import { useLocation, useNavigate } from "@solidjs/router";
import { TbOutlineMailX } from "solid-icons/tb";
import {
	type Component,
	createEffect,
	createMemo,
	createSignal,
	For,
	Match,
	Show,
	Switch,
	untrack,
} from "solid-js";
import AcceptInvitationForm from "@/components/AcceptInvitationForm/AcceptInvitationForm";
import AuthSkeleton from "@/components/AuthSkeleton/AuthSkeleton";
import ErrorState from "@/components/ErrorState/ErrorState";
import Link from "@/components/Link/Link";
import OrDivider from "@/components/OrDivider/OrDivider";
import PasskeyButton from "@/components/PasskeyButton/PasskeyButton";
import ProviderButton from "@/components/ProviderButton/ProviderButton";
import ThemeLogoIcon from "@/components/ThemeLogoIcon/ThemeLogoIcon";
import constants from "@/constants";
import { usePageTitle } from "@/hooks/usePageTitle/usePageTitle";
import api from "@/services/api";
import T from "@/translations";
import { getPostLoginPath } from "@/utils/passkeys";
import spawnToast from "@/utils/spawn-toast";

const AcceptInvitationPage: Component = () => {
	// ----------------------------------------
	// State & Hooks
	usePageTitle(() => T()("routes.auth.accept.invitation.title"));
	const location = useLocation();
	const navigate = useNavigate();
	const [targetProviderKey, setTargetProviderKey] = createSignal<string | null>(
		null,
	);

	// ---------------------------------------
	// Memos
	const token = createMemo(() => {
		const urlParams = new URLSearchParams(location.search);
		return urlParams.get("token");
	});

	// ----------------------------------------
	// Queries / Mutations
	const validateInvitation = api.auth.useValidateInvitation({
		queryParams: {
			location: {
				get token() {
					return token() ?? "";
				},
			},
		},
		enabled: () => token() !== null,
	});
	const providers = api.auth.useGetProviders({
		queryParams: {},
		enabled: () => token() !== null,
	});
	//* pages with captcha forms wait for its settings, so the widget's space is there from the first paint
	const captchaSettings = api.captcha.useGetSettings();
	const initiateProvider = api.auth.useInitiateProvider();
	const acceptWithPasskey = api.auth.useAcceptInvitationPasskey();

	// ---------------------------------------
	// Derived state
	const isLoading = createMemo(
		() =>
			validateInvitation.isLoading ||
			providers.isLoading ||
			captchaSettings.isPending,
	);
	const isInvalid = createMemo(
		() =>
			validateInvitation.isError ||
			(validateInvitation.isSuccess &&
				validateInvitation.data?.data.valid === false),
	);
	const isReady = createMemo(
		() => validateInvitation.isSuccess && providers.isSuccess,
	);
	const passwordEnabled = createMemo(
		() => providers.data?.data.disablePassword === false,
	);
	//* without password login, magic link users accept with a single button
	const passwordless = createMemo(
		() => !passwordEnabled() && providers.data?.data.magicLink === true,
	);
	const providerList = createMemo(() => providers.data?.data.providers ?? []);
	const passkeyOption = createMemo(
		() => providers.data?.data.passkeys === true && browserSupportsWebAuthn(),
	);

	// ----------------------------------------
	// Effects
	createEffect(
		() => [location.search, location.pathname, !token()] as const,
		([search, pathname, missingToken]) => {
			const urlParams = new URLSearchParams(search);

			if (missingToken) {
				navigate("/admin/login");
			}

			const errorName = urlParams.get(constants.errorQueryParams.errorName);
			const errorMessage = urlParams.get(
				constants.errorQueryParams.errorMessage,
			);

			if (errorName || errorMessage) {
				untrack(() => {
					spawnToast({
						title: errorName ?? T()("errors.generic.title"),
						message: errorMessage ?? undefined,
						status: "error",
					});
				});
				urlParams.delete(constants.errorQueryParams.errorName);
				urlParams.delete(constants.errorQueryParams.errorMessage);

				navigate(
					`${pathname}${urlParams.size > 0 ? `?${urlParams.toString()}` : ""}`,
				);
			}
		},
	);

	createEffect(
		() =>
			!initiateProvider.action.isPending &&
			(initiateProvider.action.isSuccess || initiateProvider.action.isError),
		(settled) => {
			if (settled) setTargetProviderKey(null);
		},
	);

	// ----------------------------------------
	// Render
	return (
		<Switch>
			<Match when={isLoading()}>
				<AuthSkeleton fields={2} />
			</Match>
			<Match when={isInvalid()}>
				<ErrorState
					icon={<TbOutlineMailX />}
					title={T()("auth.invitations.token.invalid.title")}
					description={T()("auth.invitations.token.invalid.description")}
					actions={
						<Link variant="primary" size="sm" href="/admin/login">
							{T()("common.back.to.login")}
						</Link>
					}
				/>
			</Match>
			<Match when={isReady()}>
				<ThemeLogoIcon class="h-8 mx-auto mb-6" />
				<h1 class="mb-1 text-center">
					{T()("routes.auth.accept.invitation.title")}
				</h1>
				<p class="text-center max-w-sm mx-auto">
					{passwordless()
						? T()("routes.auth.accept.invitation.passwordless.description")
						: T()("routes.auth.accept.invitation.description")}
				</p>

				<Show when={passwordEnabled() || passwordless()}>
					<div class="my-10">
						<AcceptInvitationForm
							token={token() as string}
							passwordless={passwordless()}
						/>
					</div>
				</Show>

				<Show when={passkeyOption() || providerList().length > 0}>
					<div class="my-8">
						<Show when={passwordEnabled() || passwordless()}>
							<OrDivider class="my-8" />
						</Show>
						<div class="flex flex-col gap-4 items-center">
							<Show when={passkeyOption()}>
								<PasskeyButton
									label={T()("auth.passkey.use.instead.option")}
									loading={acceptWithPasskey.action.isPending}
									onClick={() =>
										acceptWithPasskey.action.mutate({
											token: token() as string,
										})
									}
								/>
							</Show>
							<For each={providerList()}>
								{(p) => (
									<ProviderButton
										provider={p}
										onClick={() => {
											setTargetProviderKey(p.key);
											initiateProvider.action.mutate({
												providerKey: p.key,
												body: {
													invitationToken: token() as string,
													actionType: "invitation",
													redirectPath: getPostLoginPath(""),
												},
											});
										}}
										disabled={initiateProvider.action.isPending}
										isLoading={
											initiateProvider.action.isPending &&
											targetProviderKey() === p.key
										}
									/>
								)}
							</For>
						</div>
					</div>
				</Show>
			</Match>
		</Switch>
	);
};

export default AcceptInvitationPage;
