import { useLocation, useNavigate } from "@solidjs/router";
import type { ResponseBody, User } from "@types";
import { createEffect } from "solid-js";
import { useQuery } from "@/hooks/useQuery/useQuery";
import { queryKeys } from "@/services/query-keys";
import userPreferencesStore from "@/store/userPreferencesStore/userPreferencesStore";
import userStore from "@/store/userStore/userStore";
import type { QueryHook } from "@/types/utils";
import getLoginRedirectUrl from "@/utils/login-route";
import request, { type RequestParams } from "@/utils/request";

// oxlint-disable-next-line typescript/no-empty-object-type
interface QueryParams {}

export const getAuthenticatedUserReq = (
	options: Pick<RequestParams, "signal" | "displayErrorToast"> = {},
) =>
	request<ResponseBody<User>>({
		url: "/api/v1/account",
		...options,
	});

const useGetAuthenticatedUser = (
	params: QueryHook<QueryParams>,
	options?: {
		authLayout?: boolean;
	},
) => {
	const navigate = useNavigate();
	const location = useLocation();

	const query = useQuery(() => ({
		queryKey: queryKeys.account.session(),
		queryFn: ({ signal }) =>
			getAuthenticatedUserReq({ signal, displayErrorToast: false }),
		retry: false,
		staleTime: 30_000,
		get enabled() {
			return params.enabled ? params.enabled() : true;
		},
	}));

	createEffect(
		() => {
			if (query.isSuccess) return { user: query.data.data };
			if (query.isError && !options?.authLayout) {
				return {
					redirect: `${location.pathname}${location.search}${location.hash}`,
				};
			}
			return {};
		},
		({ user, redirect }) => {
			if (user) {
				userStore.set((state) => {
					state.user = user;
				});
				userPreferencesStore.hydrate(user.preferences ?? {});
			}
			if (redirect !== undefined) {
				navigate(getLoginRedirectUrl(redirect), { replace: true });
			}
		},
	);

	return query;
};

export default useGetAuthenticatedUser;
