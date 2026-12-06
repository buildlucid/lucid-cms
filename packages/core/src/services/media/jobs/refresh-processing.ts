import z from "zod";
import constants from "../../../constants/constants.js";
import defineJob from "../../../libs/jobs/define-job.js";
import type { JobService } from "../../../libs/jobs/types.js";
import logger from "../../../libs/logger/index.js";
import { MediaRepository } from "../../../libs/repositories/index.js";
import { LucidError } from "../../../utils/errors/index.js";
import serviceWrapper from "../../../utils/services/service-wrapper.js";
import refreshFile from "../refresh-file.js";

/**
 * Polls the least recently checked processing files in separate transactions.
 * Files still processing at their deadline are marked failed.
 */
const refreshProcessing: JobService = async ({ context }) => {
	if (context.mediaStorage.length === 0) {
		return { error: undefined, data: undefined };
	}

	const Media = new MediaRepository(context.db);
	const processingRes = await Media.selectProcessingBatch({
		adapterKeys: context.mediaStorage.map((adapter) => adapter.key),
		limit: constants.media.processingRefreshBatch,
	});
	if (processingRes.error) return processingRes;

	for (const media of processingRes.data) {
		const refreshed = await serviceWrapper(refreshFile, { transaction: true })(
			context,
			{
				adapterKey: media.storage_adapter_key,
				key: media.key,
				actor: { type: "system" },
			},
		);
		//* recorded whatever the answer, so a file that keeps erroring doesn't hold up the rest
		const checked = await Media.updateSingle({
			where: [
				{ key: "key", operator: "=", value: media.key },
				{
					key: "storage_adapter_key",
					operator: "=",
					value: media.storage_adapter_key,
				},
			],
			data: { status_checked_at: new Date().toISOString() },
		});
		if (checked.error) return checked;
		if (refreshed.error) {
			logger.warn({
				message: "A processing media file couldn't be refreshed",
				scope: constants.logScopes.lucid,
				data: {
					adapter: media.storage_adapter_key,
					key: media.key,
					reason: refreshed.error.message,
				},
			});
		}
	}

	return { error: undefined, data: undefined };
};

export const refreshProcessingMediaJob = defineJob({
	key: "core:refresh-processing-media",
	version: 1,
	input: z.null(),
	schedules: [
		{
			key: "automatic",
			cron: "*/5 * * * *",
			timezone: "UTC",
			input: null,
			when: async ({ context }) => {
				const Media = new MediaRepository(context.db);
				const processing = await Media.hasProcessing({
					adapterKeys: context.mediaStorage.map((adapter) => adapter.key),
				});
				if (processing.error) throw new LucidError(processing.error);
				return processing.data;
			},
		},
	],
	handler: async (args) => {
		const result = await refreshProcessing(args);
		if (result.error) throw new LucidError(result.error);
	},
});
