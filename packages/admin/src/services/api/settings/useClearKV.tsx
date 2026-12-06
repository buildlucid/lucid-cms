import type { ResponseBody } from "@types";
import T from "@/translations";
import request from "@/utils/request";
import serviceHelpers from "@/utils/service-helpers";

export const clearKvReq = () => {
	return request<ResponseBody<null>>({
		url: "/api/v1/settings/kv",
		csrf: true,
		method: "DELETE",
	});
};

interface UseClearKvProps {
	onSuccess?: () => void;
	onError?: () => void;
}

const useClearKv = (props: UseClearKvProps) => {
	return serviceHelpers.useMutationWrapper<unknown, ResponseBody<null>>({
		mutationFn: clearKvReq,
		getSuccessToast: () => ({
			title: T()("toasts.system.cache.title"),
			message: T()("toasts.system.cache.message"),
		}),
		invalidates: [],
		onSuccess: props.onSuccess,
		onError: props.onError,
	});
};

export default useClearKv;
