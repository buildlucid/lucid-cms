import type {
	ServiceContext,
	ServiceResponse,
} from "../../../../utils/services/types.js";
import type {
	AnyJobDefinition,
	JobEnqueueOptions,
	JobInput,
	JobReceipt,
} from "../../../jobs/types.js";
import type { Actor } from "../../../permission/actor.js";
import { runToolkitService } from "../../utils.js";
import { inputSchema } from "./schema.js";

/** Jobs of one definition to store together, each payload validated against its schema. */
export type ToolkitJobsEnqueueMultipleInput<
	Definition extends AnyJobDefinition,
> = {
	job: Definition;
	payload: readonly JobInput<Definition>[];
	/** A user actor is recorded as the jobs' creator. System jobs have none. */
	actor: Actor;
	options?: JobEnqueueOptions;
};

/** Validates and stores durable jobs in one database write using their registered payload schema. */
const enqueueMultiple = <Definition extends AnyJobDefinition>(
	context: ServiceContext,
	input: ToolkitJobsEnqueueMultipleInput<Definition>,
): ServiceResponse<JobReceipt[]> =>
	runToolkitService({
		schema: inputSchema,
		input,
		handler: async (data) => {
			const { enqueueJobs } = await import("../../../jobs/enqueue.js");

			return enqueueJobs(context, {
				job: input.job,
				payload: input.payload,
				options: {
					...data.options,
					createdByUserId:
						data.actor.type === "user" ? data.actor.userId : undefined,
				},
			});
		},
		name: {
			key: "core.toolkit.jobs.enqueue-multiple.error.name",
			defaultMessage: "Jobs Toolkit Error",
		},
		message: {
			key: "core.toolkit.jobs.enqueue-multiple.error.message",
			defaultMessage: "Lucid toolkit could not enqueue jobs.",
		},
	});

export default enqueueMultiple;
