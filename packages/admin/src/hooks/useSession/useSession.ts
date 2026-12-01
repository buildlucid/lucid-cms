import { createEffect, untrack } from "solid-js";
import { useQuery } from "@/hooks/useQuery/useQuery";
import { queries } from "@/services/queries";
import userStore from "@/store/userStore/userStore";
import { LucidError } from "@/utils/error-handling";

/**
 * Returns the current user and their sign-in status.
 *
 * @example
 * ```tsx
 * import { useSession } from "@lucidcms/admin/hooks";
 *
 * const session = useSession();
 *
 * return <p>{session.user()?.email}</p>;
 * ```
 */
export const useSession = () => {
	const query = useQuery(queries.account.session);

	createEffect(
		() => {
			if (query.isSuccess) return query.data.data;
			if (
				query.error instanceof LucidError &&
				query.error.errorRes.status === 401
			) {
				return null;
			}
		},
		(user) => {
			if (user === null) {
				untrack(() => userStore.get.reset());
			} else if (user) {
				userStore.set((state) => {
					state.user = user;
				});
			}
		},
	);

	return {
		user: () => (query.isSuccess ? query.data.data : null),
		status: () =>
			query.isPending
				? ("loading" as const)
				: query.isSuccess
					? ("authenticated" as const)
					: query.error instanceof LucidError &&
						  query.error.errorRes.status === 401
						? ("anonymous" as const)
						: ("error" as const),
		error: () => query.error,
	};
};
