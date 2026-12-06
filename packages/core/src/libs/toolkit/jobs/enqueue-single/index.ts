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

/** One job to store, validated against its definition's payload schema. */
export type ToolkitJobsEnqueueSingleInput<Definition extends AnyJobDefinition> =
	{
		job: Definition;
		payload: JobInput<Definition>;
		/** A user actor is recorded as the job's creator. System jobs have none. */
		actor: Actor;
		options?: JobEnqueueOptions;
	};

/** Validates and stores one durable job using its registered payload schema. */
const enqueueSingle = <Definition extends AnyJobDefinition>(
	context: ServiceContext,
	input: ToolkitJobsEnqueueSingleInput<Definition>,
): ServiceResponse<JobReceipt> =>
	runToolkitService({
		schema: inputSchema,
		input,
		handler: async (data) => {
			const { enqueueJob } = await import("../../../jobs/enqueue.js");

			return enqueueJob(context, {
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
			key: "core.toolkit.jobs.enqueue-single.error.name",
			defaultMessage: "Jobs Toolkit Error",
		},
		message: {
			key: "core.toolkit.jobs.enqueue-single.error.message",
			defaultMessage: "Lucid toolkit could not enqueue job.",
		},
	});

export default enqueueSingle;
