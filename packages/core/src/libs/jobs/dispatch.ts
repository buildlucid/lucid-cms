import constants from "../../constants/constants.js";
import { LucidError } from "../../utils/errors/index.js";
import type { ServiceContext, ServiceFn } from "../../utils/services/types.js";
import type { LucidDatabase } from "../db/client/index.js";
import { copy } from "../i18n/index.js";
import logger from "../logger/index.js";
import { JobsRepository } from "../repositories/index.js";

const DISPATCH_BATCH_SIZE = 100;
const DISPATCH_RETRY_BASE_MS = 1_000;
const DISPATCH_RETRY_MAX_MS = 60_000;

/**
 * Publishes ready dispatch records. Adapters without delayed delivery receive only due jobs;
 * retries wait for a scheduler tick.
 */
export const dispatchPendingJobs: ServiceFn<
	[
		data?: {
			jobIds?: readonly string[];
			limit?: number;
			createdBefore?: string;
		},
	],
	{ count: number }
> = async (context, data = {}) => {
	if (data.jobIds?.length === 0) {
		return { error: undefined, data: { count: 0 } };
	}

	const Jobs = new JobsRepository(context.db);
	const pending = await Jobs.selectPendingDispatch({
		createdBefore: data.createdBefore,
		jobIds: data.jobIds,
		limit: data.limit ?? DISPATCH_BATCH_SIZE,
		now: new Date().toISOString(),
		dueOnly: !context.queue.support.delayedDelivery,
	});
	if (pending.error) return pending;
	if (pending.data.length === 0) {
		return { error: undefined, data: { count: 0 } };
	}

	const jobIds = pending.data.map((job) => job.job_id);
	try {
		await context.queue.publish(
			context,
			pending.data.map((job) => ({
				version: 1,
				jobId: job.job_id,
				availableAt: new Date(job.available_at).toISOString(),
			})),
		);
	} catch (error) {
		const attempt = Math.max(
			0,
			...pending.data.map((job) => job.dispatch_attempts),
		);
		const nextDispatchAt = new Date(
			Date.now() +
				Math.min(DISPATCH_RETRY_BASE_MS * 2 ** attempt, DISPATCH_RETRY_MAX_MS),
		).toISOString();

		//* adapters throw LucidError with translatable copy; other errors keep their own message
		const message =
			error instanceof LucidError
				? context.translate.english(
						error.error.message ?? copy("server:core.jobs.dispatch.failed"),
					)
				: error instanceof Error
					? error.message
					: context.translate.english(copy("server:core.jobs.dispatch.failed"));

		const recorded = await Jobs.recordDispatchFailure({
			jobIds,
			message: message.slice(0, 1_000),
			nextDispatchAt,
			now: new Date().toISOString(),
		});

		logger.error({
			error,
			event: "jobs.dispatch.failed",
			message: "Job dispatch failed",
			scope: constants.logScopes.jobs,
			data: { count: jobIds.length, nextDispatchAt },
		});
		if (recorded.error) return recorded;

		return { error: undefined, data: { count: 0 } };
	}

	const marked = await Jobs.markDispatched({
		jobs: pending.data,
		now: new Date().toISOString(),
	});
	if (marked.error) return marked;

	return { error: undefined, data: { count: jobIds.length } };
};

/**
 * Publishes jobs pending at flush start. Content deployments leave dispatch to the primary
 * deployment.
 */
export const flushPendingJobs: ServiceFn<[], { count: number }> = async (
	context,
) => {
	if (context.config.role === "content") {
		return { error: undefined, data: { count: 0 } };
	}

	const createdBefore = new Date().toISOString();
	let count = 0;

	while (true) {
		const result = await dispatchPendingJobs(context, {
			createdBefore,
			limit: DISPATCH_BATCH_SIZE,
		});
		if (result.error) return result;

		count += result.data.count;
		if (result.data.count < DISPATCH_BATCH_SIZE) {
			return { error: undefined, data: { count } };
		}
	}
};

/** Transactions that already flush their jobs once they commit. */
const flushingTransactions = new WeakSet<LucidDatabase>();

/**
 * Publishes pending jobs immediately or once after commit, preventing delivery before persistence.
 * Empty transactions run no dispatch query. Logs failures for the next scheduler tick to retry.
 */
export const flushPendingJobsOnCommit = async (context: ServiceContext) => {
	const log = (error: unknown) =>
		logger.error({
			error,
			event: "jobs.dispatch.after-commit.failed",
			message: context.translate(
				"server:core.jobs.dispatch.after.commit.failed",
			),
			scope: constants.logScopes.jobs,
		});

	if (!context.db.isTransaction) {
		const dispatch = await flushPendingJobs(context);
		if (dispatch.error) log(dispatch.error);
		return;
	}
	if (flushingTransactions.has(context.db)) return;
	flushingTransactions.add(context.db);

	const committed = { ...context, db: context.db.outsideTransaction };
	await context.db.afterCommit(async () => {
		const dispatch = await flushPendingJobs(committed);
		if (dispatch.error) log(dispatch.error);
	});
};
