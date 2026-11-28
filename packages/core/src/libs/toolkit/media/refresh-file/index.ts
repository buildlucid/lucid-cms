import type z from "zod";
import type { MediaStatus } from "../../../../types/response.js";
import type {
	ServiceContext,
	ServiceResponse,
} from "../../../../utils/services/types.js";
import { runToolkitService } from "../../utils.js";
import { inputSchema } from "./schema.js";

export type ToolkitMediaRefreshFileInput = z.input<typeof inputSchema>;

/** The media using the file and its status now, or null when no media uses it. */
export type ToolkitMediaRefreshFileResult = {
	id: number;
	status: MediaStatus;
} | null;

/**
 * Re-reads a file from its storage adapter and saves what changed, for providers that report
 * finished processing, such as from a webhook. Returns null when no media uses the file.
 */
const refreshFile = (
	context: ServiceContext,
	input: ToolkitMediaRefreshFileInput,
): ServiceResponse<ToolkitMediaRefreshFileResult> =>
	runToolkitService({
		schema: inputSchema,
		input,
		handler: async (data) => {
			const [{ default: serviceWrapper }, { default: refresh }] =
				await Promise.all([
					import("../../../../utils/services/service-wrapper.js"),
					import("../../../../services/media/refresh-file.js"),
				]);

			return serviceWrapper(refresh, { transaction: true })(context, data);
		},
		name: {
			key: "core.toolkit.media.refresh-file.error.name",
			defaultMessage: "Media Toolkit Error",
		},
		message: {
			key: "core.toolkit.media.refresh-file.error.message",
			defaultMessage: "Lucid toolkit could not refresh the media file.",
		},
	});

export default refreshFile;
