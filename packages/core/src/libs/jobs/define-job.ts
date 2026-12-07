import { LucidError } from "../../utils/errors/index.js";
import { isJsonObject } from "../../utils/helpers/is-json-object.js";
import serviceWrapper from "../../utils/services/service-wrapper.js";
import type { ServiceFn } from "../../utils/services/types.js";
import { copy } from "../i18n/index.js";
import validateSchema from "../standard-schema/validate-schema.js";
import createToolkit from "../toolkit/create-toolkit.js";
import { jobDefinitionInternal } from "./registry.js";
import type {
	DefineJobOptions,
	JobDefinition,
	JobExecution,
	JobPayload,
	JobSchedule,
} from "./types.js";

const DEFAULT_RETRY_POLICY = {
	type: "exponential",
	maxAttempts: 3,
	baseDelayMs: 1_000,
	maxDelayMs: 300_000,
	jitter: "full",
} as const;

/** Applies schedule defaults without performing config validation. */
const normalizeSchedules = <Input extends JobPayload | null>(
	schedules: DefineJobOptions<string, Input>["schedules"],
): readonly JobSchedule[] =>
	(schedules ?? []).map((schedule) => ({
		key: schedule.key,
		cron: schedule.cron.trim().split(/\s+/).join(" "),
		timezone: (schedule.timezone ?? "UTC").trim(),
		input: schedule.input,
		overlap: schedule.overlap ?? "skip",
		missed: schedule.missed ?? "run-once",
		...(schedule.when ? { when: schedule.when } : {}),
	}));

/**
 * Defines a job that can be enqueued directly or run on a schedule.
 *
 * @example
 * const rebuildIndexJob = defineJob({
 * 	key: "search:rebuild-index",
 * 	version: 1,
 * 	input: z.object({ documentId: z.number() }),
 * 	schedules: [{
 * 		key: "nightly",
 * 		cron: "0 0 * * *",
 * 		timezone: "UTC",
 * 		input: { documentId: 1 },
 * 	}],
 * 	handler: async ({ context, input, execution, toolkit }) => {
 * 		await rebuildIndex(input.documentId, execution.jobId);
 * 	},
 * });
 */
const defineJob = <const Key extends string, Input extends JobPayload | null>(
	options: DefineJobOptions<Key, Input>,
): JobDefinition<Key, Input> => {
	const retry = options.retry ?? DEFAULT_RETRY_POLICY;
	const schedules = normalizeSchedules(options.schedules);

	const execute: ServiceFn<
		[input: Input, execution: JobExecution],
		undefined
	> = async (context, input, execution) => {
		try {
			await options.handler({
				context,
				input,
				execution,
				toolkit: createToolkit(context),
			});
		} catch (error) {
			//* a thrown LucidError is the handler reporting a failure; anything else is left for the consumer to log
			if (error instanceof LucidError) {
				return { error: { ...error.error }, data: undefined };
			}
			throw error;
		}

		return { error: undefined, data: undefined };
	};

	const handler = options.transaction
		? serviceWrapper(execute, {
				transaction: options.transaction,
				logError: true,
				defaultError: {
					type: "basic",
					name: copy("server:core.jobs.execution.error.name"),
					message: copy("server:core.jobs.execution.failed"),
				},
			})
		: execute;

	const parse = async (input: unknown) => {
		const result = await validateSchema(options.input, input);
		if (result.issues) {
			return {
				success: false as const,
				error: {
					type: "validation" as const,
					message: copy("server:core.jobs.payload.invalid", {
						data: { job: options.key },
					}),
					issues: result.issues,
				},
			};
		}
		if (result.value !== null && !isJsonObject(result.value)) {
			return {
				success: false as const,
				error: {
					type: "validation" as const,
					message: copy("server:core.jobs.payload.not.json", {
						data: { job: options.key },
					}),
				},
			};
		}

		return { success: true as const, data: result.value };
	};

	return {
		type: "job-definition",
		key: options.key,
		version: options.version,
		retry,
		schedules,
		[jobDefinitionInternal]: {
			runtime: {
				transaction: options.transaction ?? false,
				notifyOnFailure: options.notifyOnFailure ?? true,
				parse,
				execute: async (context, input, execution) => {
					const parsed = await parse(input);
					if (!parsed.success) {
						return { type: "invalid-payload", error: parsed.error };
					}

					const result = await handler(context, parsed.data, execution);
					if (result.error) return { type: "failed", error: result.error };
					return { type: "success" };
				},
				describe: async (input) => {
					if (!options.describe) return { success: true, data: null };
					const parsed = await validateSchema(options.input, input);
					if (parsed.issues) {
						return {
							success: false,
							error: {
								type: "validation",
								message: copy("server:core.jobs.payload.invalid", {
									data: { job: options.key },
								}),
								issues: parsed.issues,
							},
						};
					}

					try {
						const description = options.describe({ input: parsed.value });
						if (!isJsonObject(description)) {
							return {
								success: false,
								error: {
									type: "validation",
									message: copy("server:core.jobs.description.not.json", {
										data: { job: options.key },
									}),
								},
							};
						}
						return { success: true, data: description };
					} catch (cause) {
						return {
							success: false,
							error: {
								message: copy("server:core.jobs.description.failed", {
									data: { job: options.key },
								}),
								cause,
							},
						};
					}
				},
				...(options.onPermanentFailure
					? {
							onPermanentFailure: async (context, failure) => {
								const parsed = await validateSchema(
									options.input,
									failure.input,
								);
								if (parsed.issues) return;

								await options.onPermanentFailure?.({
									context,
									failure: {
										jobId: failure.jobId,
										input: parsed.value,
										attempts: failure.attempts,
										errorMessage: failure.errorMessage,
										...(failure.error ? { error: failure.error } : {}),
									},
									toolkit: createToolkit(context),
								});
							},
						}
					: {}),
			},
		},
	};
};

export default defineJob;
