import type {
	ServiceContext,
	ServiceResponse,
} from "../../../utils/services/types.js";
import getStatus, {
	type ToolkitAuthGetStatusInput,
	type ToolkitAuthStatus,
} from "./get-status/index.js";

export type ToolkitAuth = {
	/** Resolves authentication status from a server-rendered frontend request. */
	getStatus: (
		input: ToolkitAuthGetStatusInput,
	) => ServiceResponse<ToolkitAuthStatus>;
};

export const createAuthToolkit = (context: ServiceContext): ToolkitAuth => ({
	getStatus: (input) => getStatus(context, input),
});

export default createAuthToolkit;
