/** Controls worker polling and concurrency. */
export type WorkerQueuesAdapterOptions = {
	/** Maximum jobs processed at once. */
	maxConcurrentJobs?: number;
	/** Maximum jobs claimed by each poll. */
	batchSize?: number;
};
