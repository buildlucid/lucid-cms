import { Toast } from "@kobalte/core/toast";
import {
	QueryCache,
	QueryClient,
	QueryClientProvider,
} from "@tanstack/solid-query";
import { type Component, createEffect, onSettled, untrack } from "solid-js";
import Router from "@/Router";
import T, { getLocale, getReady, initAdminTranslations } from "@/translations";
import spawnToast from "@/utils/spawn-toast";
import { LucidError } from "./utils/error-handling";

const App: Component = () => {
	//* queries whose last refresh failed, so one that keeps failing is only reported once
	const failedRefreshes = new Set<string>();
	const queryClient = new QueryClient({
		queryCache: new QueryCache({
			//* Retained data hides refresh errors, so report them with a toast.
			onError: (error, query) => {
				if (query.state.data === undefined) return;
				if (failedRefreshes.has(query.queryHash)) return;
				if (error instanceof DOMException && error.name === "AbortError") {
					return;
				}
				if (
					error instanceof LucidError &&
					(error.toasted || error.errorRes.status === 401)
				) {
					return;
				}

				failedRefreshes.add(query.queryHash);
				spawnToast({
					title: T()("states.refresh.failed.title"),
					message: T()("states.refresh.failed.message"),
					status: "error",
				});
			},
			onSuccess: (_data, query) => {
				failedRefreshes.delete(query.queryHash);
			},
		}),
		defaultOptions: {
			queries: {
				retry: (failureCount, error) => {
					if (failureCount >= 2) return false;
					if (
						error instanceof LucidError &&
						error.errorRes.status >= 400 &&
						error.errorRes.status < 500
					)
						return false;
					return !(
						error instanceof DOMException && error.name === "AbortError"
					);
				},
			},
		},
	});

	// ---------------------------------
	// Effects
	onSettled(() => {
		void initAdminTranslations();
	});

	createEffect(
		getLocale,
		() => {
			if (!untrack(getReady)) return;
			void queryClient.invalidateQueries();
		},
		{ defer: true },
	);

	// ---------------------------------
	// Render
	return (
		<QueryClientProvider client={queryClient}>
			<Toast.Region duration={5000} topLayer>
				<Toast.List class="fixed bottom-8 left-8 z-100 flex flex-col gap-2 outline-none" />
			</Toast.Region>
			<Router />
		</QueryClientProvider>
	);
};

export default App;
