import type { ErrorCode } from "../../exports/types.js";

/**
 * Maps HTTP statuses to fallback error codes. Other 4xx errors use `validation` and 424 means a
 * dependency failed. Session refresh requires an explicit `authorization` code.
 */
const codeForStatus = (status: number): ErrorCode => {
	switch (status) {
		case 401:
			return "invalid_credentials";
		case 403:
			return "forbidden";
		case 404:
		case 410:
			return "not_found";
		case 409:
			return "conflict";
		case 429:
			return "rate_limit";
	}
	if (status >= 400 && status < 500 && status !== 424) return "validation";
	return "server_error";
};

export default codeForStatus;
