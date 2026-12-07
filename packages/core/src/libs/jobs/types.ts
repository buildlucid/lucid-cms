import type z from "zod";
import type { LucidErrorData } from "../../types/errors.js";
import type {
	ServiceContext,
	ServiceResponse,
} from "../../utils/services/types.js";
import type { StandardSchemaV1 } from "../standard-schema/types.js";
import type { Toolkit } from "../toolkit/types.js";
import type {
	jobDispatchStatusSchema,
	jobScheduleMissedSchema,
	jobScheduleOverlapSchema,
	jobStatusSchema,
} from "./payload.js";
import type { jobDefinitionInternal } from "./registry.js";

/** A value that can be stored in a durable job payload. */
export type JobValue =
	| string
	| number
	| boolean
	| null
	| readonly JobValue[]
	| { readonly [key: string]: JobValue };

/** A JSON object stored as a durable job's input or display data. */
export type JobPayload = { readonly [key: string]: JobValue };

/** The persisted lifecycle state of a job. */
export type JobStatus = z.infer<typeof jobStatusSchema>;

/** Whether a queued job still needs to be sent to its adapter. */
export type JobDispatchStatus = z.infer<typeof jobDispatchStatusSchema>;

/** Controls how Lucid retries a job after its handler fails. */
export type JobRetryPolicy =
	| { readonly type: "none" }
	| {
			readonly type: "exponential";
			/** Total attempts, including the first execution. */
			readonly maxAttempts: number;
			/** Delay before the first retry, in milliseconds. */
			readonly baseDelayMs: number;
			/** Maximum delay between attempts, in milliseconds. */
			readonly maxDelayMs: number;
			/** Whether retry delays are randomized to spread concurrent work. */
			readonly jitter: "none" | "full";
	  };

/** Cron timing shared by job schedules, routines and deploys. */
export type ScheduleTiming = {
	/** Five-field cron expression with minute precision. */
	readonly cron: string;
	/** IANA timezone used to evaluate the expression. Defaults to UTC. */
	readonly timezone?: string;
};

/** Controls whether two occurrences of the same schedule may run together. */
export type JobScheduleOverlap = z.infer<typeof jobScheduleOverlapSchema>;

/** Controls what happens when the runtime misses one or more occurrences. */
export type JobScheduleMissed = z.infer<typeof jobScheduleMissedSchema>;

/**
 * Skips due occurrences with no work. Admin and CLI runs bypass this check.
 *
 * @remarks Runs inside the scheduler transaction; keep it to a quick read. A throw skips the
 * occurrence.
 */
export type JobScheduleCheck = (args: {
	context: ServiceContext;
	toolkit: Toolkit;
	/** The occurrence being decided, as an ISO string. */
	scheduledFor: string;
}) => boolean | Promise<boolean>;

/** A resolved schedule attached to a job definition. */
export type JobSchedule = ScheduleTiming & {
	/** Stable identifier, unique within the job definition. */
	readonly key: string;
	readonly timezone: string;
	/** Static input enqueued for each occurrence. */
	readonly input: JobPayload | null;
	/** The resolved overlap policy. */
	readonly overlap: JobScheduleOverlap;
	/** The resolved missed-occurrence policy. */
	readonly missed: JobScheduleMissed;
	/**
	 * Skips due occurrences with no work. Admin and CLI runs bypass this check.
	 *
	 * @remarks Runs inside the scheduler transaction; keep it to a quick read. A throw skips the
	 * occurrence.
	 */
	readonly when?: JobScheduleCheck;
};

/** Options for attaching a recurring schedule to a job definition. */
export type DefineJobSchedule<Input extends JobPayload | null> =
	ScheduleTiming & {
		/** Stable identifier, unique within the job definition. */
		readonly key: string;
		/** Static input enqueued for each occurrence. */
		readonly input: Input;
		/** Whether a new occurrence can run while an earlier one remains active. Defaults to skip. */
		readonly overlap?: JobScheduleOverlap;
		/** How to handle occurrences missed between scheduler ticks. Defaults to run-once. */
		readonly missed?: JobScheduleMissed;
		/**
		 * Skips due occurrences with no work. Admin and CLI runs bypass this check.
		 *
		 * @remarks Runs inside the scheduler transaction; keep it to a quick read. A throw skips the
		 * occurrence.
		 */
		readonly when?: JobScheduleCheck;
	};

/** Identifies how a durable job was created. */
export type JobTrigger =
	| { readonly type: "enqueue" }
	| {
			readonly type: "schedule";
			readonly scheduleKey: string;
			readonly scheduledFor: string;
	  };

/** Metadata supplied to each job handler execution. */
export type JobExecution = {
	/** Stable identifier that handlers can use as an idempotency key. */
	readonly jobId: string;
	/** Current attempt, starting at one. */
	readonly attempt: number;
	/** Maximum attempts allowed for this job. */
	readonly maxAttempts: number;
	/** What created this durable job. */
	readonly trigger: JobTrigger;
	/** Aborted when cancellation is requested or ownership of the lease is lost. */
	readonly signal: AbortSignal;
};

/** What a job handler receives for one execution. */
export type JobHandlerArgs<Input extends JobPayload | null = null> = {
	context: ServiceContext;
	input: Input;
	execution: JobExecution;
	toolkit: Toolkit;
};

/**
 * Job handlers may run again after a crash and must make side effects idempotent. Return nothing
 * when the work is done and throw to fail the attempt.
 */
export type JobHandler<Input extends JobPayload | null = null> = (
	args: JobHandlerArgs<Input>,
) => void | Promise<void>;

/** A core job's work written as a service, which its handler runs and throws for. */
export type JobService<Input extends JobPayload | null = null> = (
	args: JobHandlerArgs<Input>,
) => ServiceResponse<undefined>;

/** Details passed to a job's permanent failure hook. */
export type JobPermanentFailure<Input extends JobPayload | null> = {
	readonly jobId: string;
	readonly input: Input;
	readonly attempts: number;
	readonly errorMessage: string;
	/** The handler's error when it failed by throwing a LucidError. */
	readonly error?: LucidErrorData;
};

/** Handles permanent failure when the stored input can still be parsed by the job schema. */
export type JobPermanentFailureHandler<Input extends JobPayload | null> =
	(args: {
		context: ServiceContext;
		failure: JobPermanentFailure<Input>;
		toolkit: Toolkit;
	}) => Promise<void> | void;

type JobPayloadParseResult =
	| { success: true; data: JobPayload | null }
	| { success: false; error: LucidErrorData };

type JobHandlerResult =
	| { type: "success" }
	| { type: "invalid-payload"; error: LucidErrorData }
	| { type: "failed"; error: LucidErrorData };

type JobDescriptionResult =
	| { success: true; data: JobPayload | null }
	| { success: false; error: LucidErrorData };

type JobDefinitionRuntime = {
	/** Keeps the handler's database writes and job completion in one transaction. */
	transaction: boolean;
	/** Sends the job failed notification when the job fails for good. */
	notifyOnFailure: boolean;
	parse: (input: unknown) => Promise<JobPayloadParseResult>;
	execute: (
		context: ServiceContext,
		input: unknown,
		execution: JobExecution,
	) => Promise<JobHandlerResult>;
	describe: (input: unknown) => Promise<JobDescriptionResult>;
	onPermanentFailure?: (
		context: ServiceContext,
		failure: Omit<JobPermanentFailure<JobPayload | null>, "input"> & {
			input: unknown;
		},
	) => Promise<void>;
};

/** An opaque, versioned job definition created by `defineJob`. */
export type JobDefinition<
	Key extends string = string,
	Input extends JobPayload | null = JobPayload | null,
> = {
	readonly type: "job-definition";
	readonly key: Key;
	readonly version: number;
	readonly retry: JobRetryPolicy;
	readonly schedules: readonly JobSchedule[];
	readonly [jobDefinitionInternal]: {
		readonly input?: Input;
		readonly runtime: JobDefinitionRuntime;
	};
};

/** Any job definition accepted by Lucid config. */
export type AnyJobDefinition = JobDefinition<string, JobPayload | null>;

/** Resolves the input type accepted by a job definition. */
export type JobInput<Definition extends AnyJobDefinition> =
	Definition extends JobDefinition<string, infer Input> ? Input : never;

/** Options used to define a versioned job and its handler. */
export type DefineJobOptions<
	Key extends string,
	Input extends JobPayload | null,
> = {
	/** Stable, namespaced identifier such as `plugin:rebuild-index`. */
	key: Key;
	/** Increment when the stored payload or handler contract changes. */
	version: number;
	/** Validates job payloads before storage or handling. */
	input: StandardSchemaV1<unknown, Input>;
	/** Defaults to 3 attempts with exponential backoff, a 1-second base, a 5-minute cap and full jitter. */
	retry?: JobRetryPolicy;
	/** Commits the handler's database writes and job completion together. Omit to run without starting a transaction. */
	transaction?: boolean;
	/** Recurring schedules that enqueue this job through the normal durable path. */
	schedules?: readonly DefineJobSchedule<Input>[];
	/** Handles one validated execution. */
	handler: JobHandler<Input>;
	/** Returns JSON-safe metadata shown in the admin UI. */
	describe?: (args: { input: Input }) => JobPayload;
	/** Runs after permanent failure; hook errors are logged without changing the job. */
	onPermanentFailure?: JobPermanentFailureHandler<Input>;
	/** Tells everyone who can read jobs when this job fails for good. Repeat failures only tell them again once the job has completed in between. Turn off when the job reports its own failures. Defaults to true. */
	notifyOnFailure?: boolean;
};

/** Optional scheduling values used when a job is enqueued. */
export type JobEnqueueOptions = {
	/** Earliest time the job can be handled. */
	runAt?: Date;
	/** Prevents the same logical job from being stored more than once. */
	idempotencyKey?: string;
};

/** Scheduling and audit values used by Lucid when it enqueues a job. */
export type InternalJobEnqueueOptions = JobEnqueueOptions & {
	/** User recorded as the creator of the job. */
	createdByUserId?: number;
	/** Internal trigger metadata retained with the durable job. */
	trigger?: JobTrigger;
};

/** Identifies a durable job accepted by the queue. */
export type JobReceipt = {
	readonly jobId: string;
	readonly key: string;
	readonly version: number;
};

/** The outcome of a job cancellation request. */
export type JobCancelResult =
	| { type: "canceled" }
	| { type: "cancellation-requested" }
	| {
			type: "already-finished";
			status: Exclude<JobStatus, "queued" | "running">;
	  }
	| { type: "conflict"; status: Extract<JobStatus, "queued" | "running"> }
	| { type: "not-found" };

/**
 * Tells a queue transport how to handle a delivery. Only `retry-transport`
 * should be retried; every other result can be acknowledged.
 */
export type JobConsumptionResult =
	| { type: "completed" }
	| { type: "failed" }
	| { type: "retry-scheduled"; availableAt: string }
	| { type: "ignored" }
	| { type: "retry-transport"; delayMs?: number };
