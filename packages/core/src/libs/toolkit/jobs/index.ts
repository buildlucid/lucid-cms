import type {
	ServiceContext,
	ServiceResponse,
} from "../../../utils/services/types.js";
import type {
	AnyJobDefinition,
	JobCancelResult,
	JobReceipt,
} from "../../jobs/types.js";
import cancelMultiple, {
	type ToolkitJobsCancelMultipleInput,
} from "./cancel-multiple/index.js";
import cancelSingle, {
	type ToolkitJobsCancelSingleInput,
} from "./cancel-single/index.js";
import enqueueMultiple, {
	type ToolkitJobsEnqueueMultipleInput,
} from "./enqueue-multiple/index.js";
import enqueueSingle, {
	type ToolkitJobsEnqueueSingleInput,
} from "./enqueue-single/index.js";

/** Helpers for enqueueing and canceling durable jobs. */
export type ToolkitJobs = {
	/**
	 * Validates and stores one durable job for execution.
	 *
	 * @example
	 * ```ts
	 * await toolkit.jobs.enqueueSingle({
	 *   job: rebuildIndexJob,
	 *   payload: { collectionKey: "page" },
	 *   actor: { type: "system" },
	 * });
	 * ```
	 */
	enqueueSingle: <Definition extends AnyJobDefinition>(
		input: ToolkitJobsEnqueueSingleInput<Definition>,
	) => ServiceResponse<JobReceipt>;
	/** Validates and stores multiple durable jobs in one database write. */
	enqueueMultiple: <Definition extends AnyJobDefinition>(
		input: ToolkitJobsEnqueueMultipleInput<Definition>,
	) => ServiceResponse<JobReceipt[]>;
	/** Cancels a queued job or asks a running job to stop. */
	cancelSingle: (
		input: ToolkitJobsCancelSingleInput,
	) => ServiceResponse<JobCancelResult>;
	/** Cancels multiple jobs and returns each outcome in input order. */
	cancelMultiple: (
		input: ToolkitJobsCancelMultipleInput,
	) => ServiceResponse<JobCancelResult[]>;
};

/** Creates durable job helpers for a toolkit instance. */
export const createJobsToolkit = (context: ServiceContext): ToolkitJobs => ({
	enqueueSingle: (input) => enqueueSingle(context, input),
	enqueueMultiple: (input) => enqueueMultiple(context, input),
	cancelSingle: (input) => cancelSingle(context, input),
	cancelMultiple: (input) => cancelMultiple(context, input),
});

export default createJobsToolkit;
