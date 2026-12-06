import type z from "zod";
import type {
	ServiceContext,
	ServiceResponse,
} from "../../../../utils/services/types.js";
import type { JobCancelResult } from "../../../jobs/types.js";
import { runToolkitService } from "../../utils.js";
import { inputSchema } from "./schema.js";

export type ToolkitJobsCancelMultipleInput = z.input<typeof inputSchema>;

/** Cancels queued jobs or asks running jobs to stop, returning each outcome in input order. */
const cancelMultiple = (
	context: ServiceContext,
	input: ToolkitJobsCancelMultipleInput,
): ServiceResponse<JobCancelResult[]> =>
	runToolkitService({
		schema: inputSchema,
		input,
		handler: async (data) => {
			const { cancelJobs } = await import("../../../jobs/cancel.js");

			return cancelJobs(context, { ids: data.ids });
		},
		name: {
			key: "core.toolkit.jobs.cancel-multiple.error.name",
			defaultMessage: "Jobs Toolkit Error",
		},
		message: {
			key: "core.toolkit.jobs.cancel-multiple.error.message",
			defaultMessage: "Lucid toolkit could not cancel jobs.",
		},
	});

export default cancelMultiple;
