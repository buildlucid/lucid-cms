import type { LucidErrorData } from "../../exports/types.js";
import { copy } from "../../libs/i18n/copy.js";

/**
 * Fills in the status, name, message and code an error type implies, keeping any the error already has.
 * Authorization errors get no default code, as the admin refreshes its session on `authorization`.
 */
const errorTypeDefaults = (error: LucidErrorData) => {
	switch (error.type) {
		case "validation": {
			return {
				status: error.status ?? 400,
				name: error.name ?? copy("server:core.errors.validation.name"),
				message: error.message ?? copy("server:core.errors.validation.message"),
				code: error.code ?? "validation",
			};
		}
		case "authorization": {
			return {
				status: error.status ?? 401,
				name: error.name ?? copy("server:core.errors.authorization.name"),
				message:
					error.message ?? copy("server:core.authorization.error.message"),
				code: error.code,
			};
		}
		case "forbidden": {
			return {
				status: error.status ?? 403,
				name: error.name ?? copy("server:core.errors.forbidden.name"),
				message: error.message ?? copy("server:core.forbidden.error.message"),
				code: error.code ?? "forbidden",
			};
		}
		default: {
			return {
				status: error.status,
				name: error.name ?? copy("server:core.errors.default.name"),
				message: error.message ?? copy("server:core.errors.default.message"),
				code: error.code,
			};
		}
	}
};

export default errorTypeDefaults;
