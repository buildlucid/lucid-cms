import z from "zod";
import constants from "../../../constants/constants.js";
import defineJob from "../../../libs/jobs/define-job.js";
import type { JobService } from "../../../libs/jobs/types.js";
import { LucidError } from "../../../utils/errors/index.js";
import resolve from "../../notifications/resolve.js";
import upsert from "../../notifications/upsert.js";
import getStorageUsage from "../get-storage-usage.js";
import { mediaNotificationKeys } from "../notifications/keys.js";
import { storageThresholdReachedNotification } from "../notifications/storage-threshold-reached.js";

/**
 * Compares media storage with its limit. Crossing a threshold notifies the
 * audience, climbing to a higher one notifies them again, and dropping below
 * the lowest resolves the notification.
 */
const checkStorage: JobService = async ({ context }) => {
	const storageLimit = context.config.media.limits.storageBytes;
	if (storageLimit === false) return { error: undefined, data: undefined };

	const usageRes = await getStorageUsage(context);
	if (usageRes.error) return usageRes;

	const storageUsed = usageRes.data.total;
	const percentUsed =
		storageLimit <= 0 ? 100 : (storageUsed / storageLimit) * 100;
	const threshold = constants.notifications.storageThresholds
		.filter((candidate) => percentUsed >= candidate)
		.at(-1);

	if (threshold === undefined) {
		return resolve(context, {
			definition: storageThresholdReachedNotification,
			key: mediaNotificationKeys.storage,
		});
	}

	const upsertRes = await upsert(context, {
		definition: storageThresholdReachedNotification,
		key: mediaNotificationKeys.storage,
		fingerprint: String(threshold),
		data: {
			thresholdPercent: threshold,
			percentUsed: Math.floor(percentUsed),
			storageUsed,
			storageLimit,
			storageRemaining: Math.max(0, storageLimit - storageUsed),
		},
	});
	if (upsertRes.error) return upsertRes;

	return { error: undefined, data: undefined };
};

export const checkStorageJob = defineJob({
	key: "core:check-storage",
	version: 1,
	input: z.null(),
	transaction: true,
	schedules: [
		{
			key: "automatic",
			cron: "0 0 * * *",
			timezone: "UTC",
			input: null,
		},
	],
	handler: async (args) => {
		const result = await checkStorage(args);
		if (result.error) throw new LucidError(result.error);
	},
});
