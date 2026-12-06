import { queryKeys } from "@/services/query-keys";
import T from "@/translations";
import type { DeployRunCancellation } from "@/utils/deploys";
import request from "@/utils/request";
import serviceHelpers from "@/utils/service-helpers";

type Params = {
	id: number;
	/** How the cancel plays out, for the toast. */
	cancellation: DeployRunCancellation;
};

const useCancelRun = () =>
	serviceHelpers.useMutationWrapper<Params, undefined>({
		mutationFn: (params) =>
			request<undefined>({
				url: `/api/v1/deploys/runs/${params.id}/cancel`,
				csrf: true,
				method: "POST",
			}),
		invalidates: [queryKeys.deploys.list(), queryKeys.deploys.runs()],
		getSuccessToast: (_response, params) => {
			switch (params.cancellation) {
				case "queued":
					return {
						title: T()("toasts.deploys.run.canceled.queued.title"),
						message: T()("toasts.deploys.run.canceled.queued.message"),
					};
				case "host":
					return {
						title: T()("toasts.deploys.run.canceled.host.title"),
						message: T()("toasts.deploys.run.canceled.host.message"),
					};
				case "waiting":
					return {
						title: T()("toasts.deploys.run.canceled.waiting.title"),
						message: T()("toasts.deploys.run.canceled.waiting.message"),
					};
			}
		},
	});

export default useCancelRun;
