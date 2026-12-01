import { useNavigate } from "@solidjs/router";
import { TbOutlineAlertTriangle } from "solid-icons/tb";
import { type Component, createEffect, Match, Switch } from "solid-js";
import AuthSkeleton from "@/components/AuthSkeleton/AuthSkeleton";
import ErrorState from "@/components/ErrorState/ErrorState";
import Link from "@/components/Link/Link";
import SetupForm from "@/components/SetupForm/SetupForm";
import ThemeLogoIcon from "@/components/ThemeLogoIcon/ThemeLogoIcon";
import { usePageTitle } from "@/hooks/usePageTitle/usePageTitle";
import api from "@/services/api";
import T from "@/translations";

const SetupPage: Component = () => {
	// ----------------------------------------
	// State & Hooks
	usePageTitle(() => T()("routes.auth.setup.page.title"));
	const navigate = useNavigate();

	// ----------------------------------------
	// Queries
	const setupRequired = api.auth.useSetupRequired({
		queryParams: {},
	});
	//* pages with captcha forms wait for its settings, so the widget's space is there from the first paint
	const captchaSettings = api.captcha.useGetSettings();

	// ----------------------------------------
	// Effects
	createEffect(
		() => setupRequired.isSuccess && !setupRequired.data.data.setupRequired,
		(complete) => {
			if (complete) navigate("/admin/login");
		},
	);

	// ----------------------------------------
	// Render
	return (
		<Switch>
			<Match when={setupRequired.isLoading || captchaSettings.isPending}>
				<AuthSkeleton fields={6} />
			</Match>
			<Match when={setupRequired.isError}>
				<ErrorState
					icon={<TbOutlineAlertTriangle />}
					title={T()("errors.generic.title")}
					description={T()("errors.generic.message")}
					actions={
						<Link variant="primary" size="sm" href="/admin/login">
							{T()("common.back.to.login")}
						</Link>
					}
				/>
			</Match>
			<Match
				when={setupRequired.isSuccess && setupRequired.data.data.setupRequired}
			>
				<div class="mb-10 text-center">
					<ThemeLogoIcon class="h-8 mx-auto mb-6" />
					<h1 class="mb-1">{T()("routes.auth.setup.title")}</h1>
					<p class="max-w-sm mx-auto">{T()("routes.auth.setup.description")}</p>
				</div>
				<SetupForm />
			</Match>
		</Switch>
	);
};

export default SetupPage;
