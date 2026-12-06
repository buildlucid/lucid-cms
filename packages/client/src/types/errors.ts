import type { ErrorResponse } from "@lucidcms/types";

export type LucidClientErrorKind =
	| "http"
	| "network"
	| "timeout"
	| "abort"
	| "parse"
	| "configuration";

/** A failed request, including its category and whether it is eligible for retry. */
export interface LucidClientError {
	kind: LucidClientErrorKind;
	name: string;
	message: string;
	status?: number;
	/** Lucid's reason for an HTTP error, such as `rate_limit` or `invalid_token`. */
	code?: ErrorResponse["code"];
	errors?: ErrorResponse["errors"];
	retryable: boolean;
	cause?: unknown;
}

/** Successful result, with the payload as data beside the original Response. */
export type LucidClientSuccess<TData> = {
	data: TData;
	error: undefined;
	response: Response;
};

/** Failed result. Data is undefined; response is present only when an HTTP response was received. */
export type LucidClientFailure = {
	data: undefined;
	error: LucidClientError;
	response?: Response;
};

/** Check error before reading data. HTTP, network, parse, timeout and cancellation failures use the same result shape. */
export type LucidClientResponse<TData> =
	| LucidClientSuccess<TData>
	| LucidClientFailure;
