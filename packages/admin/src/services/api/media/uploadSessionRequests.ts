import type {
	ResponseBody,
	UploadSessionPart,
	UploadSessionStateResponse,
} from "@types";
import request, { type RequestParams } from "@/utils/request";

export const getUploadSessionReq = (sessionId: string) => {
	return request<ResponseBody<UploadSessionStateResponse>>({
		url: `/api/v1/media/upload-session/${sessionId}`,
		csrf: true,
		method: "GET",
	});
};

export const getUploadPartUrlsReq = (params: {
	sessionId: string;
	partNumbers: number[];
}) => {
	return request<
		ResponseBody<{
			parts: Array<{
				partNumber: number;
				url: string;
				headers?: Record<string, string>;
			}>;
		}>
	>({
		url: `/api/v1/media/upload-session/${params.sessionId}/parts`,
		csrf: true,
		method: "POST",
		body: {
			partNumbers: params.partNumbers,
		},
	});
};

export const completeUploadSessionReq = ({
	sessionId,
	parts,
	...options
}: Pick<RequestParams, "signal" | "displayErrorToast"> & {
	sessionId: string;
	parts?: UploadSessionPart[];
}) => {
	return request<ResponseBody<{ key: string }>>({
		url: `/api/v1/media/upload-session/${sessionId}/complete`,
		csrf: true,
		method: "POST",
		body: {
			parts,
		},
		...options,
	});
};

export const abortUploadSessionReq = (sessionId: string) => {
	return request<ResponseBody<undefined>>({
		url: `/api/v1/media/upload-session/${sessionId}`,
		csrf: true,
		method: "DELETE",
	});
};
