import z from "zod";
import defineJob from "../../../libs/jobs/define-job.js";
import type { JobService } from "../../../libs/jobs/types.js";
import { MediaRepository } from "../../../libs/repositories/index.js";
import { LucidError } from "../../../utils/errors/index.js";
import permanentlyDeleteMedia from "../helpers/permanently-delete-media.js";

const input = z.object({ mediaId: z.number().int().positive() });

/**
 * Permanently deletes media left in the bin past its retention. Checks again under the row's lock,
 * as it may have been restored, binned again or deleted since the job was queued.
 */
const hardDeleteSingleMedia: JobService<z.infer<typeof input>> = async ({
	context,
	input,
}) => {
	const Media = new MediaRepository(context.db);

	const lockRes = await Media.lockForUpdate({ id: input.mediaId });
	if (lockRes.error) return lockRes;

	const expiredRes = await Media.selectSingle({
		select: ["id"],
		where: [
			{ key: "id", operator: "=", value: input.mediaId },
			{
				key: "is_deleted",
				operator: "=",
				value: context.config.db.getDefault("boolean", "true"),
			},
			{
				key: "deleted_at",
				operator: "<",
				value: new Date(
					Date.now() -
						context.config.retention.deletedMedia * 24 * 60 * 60 * 1000,
				).toISOString(),
			},
		],
	});
	if (expiredRes.error) return expiredRes;
	if (!expiredRes.data) return { error: undefined, data: undefined };

	return permanentlyDeleteMedia(context, {
		id: input.mediaId,
		actor: { type: "system" },
	});
};

export const hardDeleteSingleMediaJob = defineJob({
	key: "core:delete-media",
	version: 1,
	input,
	//* holds the row's lock until the delete commits, so a restore waits for it or is seen by it
	transaction: true,
	handler: async (args) => {
		const result = await hardDeleteSingleMedia(args);
		if (result.error) throw new LucidError(result.error);
	},
	describe: ({ input: { mediaId } }) => ({ mediaId }),
});
