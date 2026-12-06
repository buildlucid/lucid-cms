import type { PreviewSession } from "../../../exports/types.js";
import type {
	ServiceContext,
	ServiceResponse,
} from "../../../utils/services/types.js";
import getState, {
	type ToolkitPreviewState,
	type ToolkitPreviewsGetStateInput,
} from "./get-state/index.js";
import resolve, { type ToolkitPreviewsResolveInput } from "./resolve/index.js";

export type ToolkitPreviews = {
	/** Resolves preview state and synchronizes its session for a frontend request. */
	getState: (
		input: ToolkitPreviewsGetStateInput,
	) => ServiceResponse<ToolkitPreviewState>;
	/** Validates a preview token and returns its runtime metadata. */
	resolve: (
		input: ToolkitPreviewsResolveInput,
	) => ServiceResponse<PreviewSession>;
};

export const createPreviewsToolkit = (
	context: ServiceContext,
): ToolkitPreviews => ({
	getState: (input) => getState(context, input),
	resolve: (input) => resolve(context, input),
});

export default createPreviewsToolkit;
