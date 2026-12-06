import type z from "zod";
import type {
	ServiceContext,
	ServiceResponse,
} from "../../../../utils/services/types.js";
import type { JobCancelResult } from "../../../jobs/types.js";
import { runToolkitService } from "../../utils.js";
import { inputSchema } from "./schema.js";

export type ToolkitJobsCancelSingleInput = z.input<typeof inputSchema>;

/** Cancels a queued job or asks a running job to stop. */
const cancelSingle = (
	context: ServiceContext,
	input: ToolkitJobsCancelSingleInput,
): ServiceResponse<JobCancelResult> =>
	runToolkitService({
		schema: inputSchema,
		input,
		handler: async (data) => {
			const { cancelJob } = await import("../../../jobs/cancel.js");

			return cancelJob(context, { id: data.id });
		},
		name: {
			key: "core.toolkit.jobs.cancel-single.error.name",
			defaultMessage: "Jobs Toolkit Error",
		},
		message: {
			key: "core.toolkit.jobs.cancel-single.error.message",
			defaultMessage: "Lucid toolkit could not cancel job.",
		},
	});

export default cancelSingle;
