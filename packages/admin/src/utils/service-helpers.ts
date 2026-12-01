import type { QueryKey } from "@tanstack/solid-query";
import { useQueryClient } from "@tanstack/solid-query";
import type { ErrorResponse } from "@types";
import { type Accessor, createSignal, onCleanup } from "solid-js";
import { useMutation } from "@/hooks/useMutation/useMutation";
import { validateSetError } from "@/utils/error-handling";
import helpers from "@/utils/helpers";
import type { QueryBuilderProps } from "@/utils/query-builder";
import spawnToast from "@/utils/spawn-toast";

type QueryParamsValueT = Accessor<unknown> | unknown;

interface QueryParams {
	queryString?: Accessor<string> | string;
	filters?: Record<string, QueryParamsValueT>;
	location?: Record<string, QueryParamsValueT>;
	headers?: Record<string, QueryParamsValueT>;
	include?: Record<string, QueryParamsValueT>;
	exclude?: Record<string, QueryParamsValueT>;
	perPage?: Accessor<number> | number;
}

interface MutationWrapperProps<Params, Response> {
	mutationFn: (_params: Params) => Promise<Response>;
	getSuccessToast?: (
		_data: Response,
		_params: Params,
	) => { title: string; message: string } | undefined;
	getErrorToast?: (
		_error: unknown,
		_params: Params,
	) => { title: string; message: string } | undefined;
	invalidates?: readonly QueryKey[];
	onSuccess?: (_data: Response, _params: Params) => void;
	onError?: (_errors: ErrorResponse | undefined, _params: Params) => void;
	onMutate?: (_params: Params) => void;
}

// -------------------------------------------------
// Get Service Helpers

// Resolve all values in an object
const resolveObject = (obj?: Record<string, QueryParamsValueT>) => {
	if (!obj) return obj;

	const result: Record<string, QueryParamsValueT> = {};
	for (const key in obj) {
		if (Object.hasOwn(obj, key)) {
			result[key] = helpers.resolveValue(obj[key]);
		}
	}
	return result;
};

// Get query params
const getQueryParams = <T extends QueryParams>(params: T) => {
	const { queryString, filters, location, headers, include, perPage, exclude } =
		params;

	return {
		queryString: helpers.resolveValue(queryString) as string,
		filters: resolveObject(filters) as QueryBuilderProps["filters"],
		location: resolveObject(location),
		headers: resolveObject(headers) as Record<string, string>,
		include: resolveObject(include) as Record<string, boolean>,
		exclude: resolveObject(exclude) as Record<string, boolean>,
		perPage: helpers.resolveValue(perPage) as number,
	};
};

// Get query key
const getQueryKey = (params: ReturnType<typeof getQueryParams>) => {
	return JSON.stringify(params);
};

// -------------------------------------------------
// Mutation Service Helpers

// Mutation wrapper
const useMutationWrapper = <Params, Response>({
	mutationFn,
	getSuccessToast,
	getErrorToast,
	invalidates = [],
	onSuccess,
	onError,
	onMutate,
}: MutationWrapperProps<Params, Response>) => {
	const [errors, setErrors] = createSignal<ErrorResponse>();
	const queryClient = useQueryClient();

	const mutation = useMutation(() => ({
		mutationFn,
		onSuccess: (data, params) => {
			if (getSuccessToast) {
				const successToastData = getSuccessToast(data, params);
				if (successToastData) {
					spawnToast({
						title: successToastData.title,
						message: successToastData.message,
						status: "success",
					});
				}
			}

			setErrors(undefined);
			if (onSuccess) onSuccess(data, params);

			for (const query of invalidates) {
				queryClient.invalidateQueries({
					queryKey: query,
				});
			}
		},
		onError: (error, params) => {
			if (getErrorToast) {
				const errorToast = getErrorToast(error, params);
				if (errorToast) {
					spawnToast({
						title: errorToast.title,
						message: errorToast.message,
						status: "error",
					});
				}
			}

			const errors = validateSetError(error);
			setErrors(errors);
			onError?.(errors, params);
		},
		onMutate: onMutate,
	}));

	onCleanup(() => {
		setErrors(undefined);
	});

	return {
		action: mutation,
		errors: errors,
		reset: () => {
			setErrors(undefined);
			mutation.reset();
		},
	};
};

// -------------------------------------------------
// Export
const serviceHelpers = {
	getQueryParams,
	getQueryKey,
	useMutationWrapper,
};

export default serviceHelpers;
