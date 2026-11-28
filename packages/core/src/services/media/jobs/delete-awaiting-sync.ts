import z from "zod";
import constants from "../../../constants/constants.js";
import defineJob from "../../../libs/jobs/define-job.js";
import type { JobService } from "../../../libs/jobs/types.js";
import { MediaAwaitingSyncRepository } from "../../../libs/repositories/index.js";
import { LucidError } from "../../../utils/errors/index.js";
import deletePendingUpload from "../helpers/delete-pending-upload.js";

const input = z.object({
	key: z.string().min(1),
	adapterKey: z.string().min(1),
});

/**
 * Claims an expired upload before deleting its file to avoid racing registration.
 */
const deleteAwaitingSync: JobService<z.infer<typeof input>> = async ({
	context,
	input,
}) => {
	const MediaAwaitingSync = new MediaAwaitingSyncRepository(context.db);

	const claimed = await MediaAwaitingSync.deleteSingle({
		where: [
			{ key: "key", operator: "=", value: input.key },
			{ key: "adapter_key", operator: "=", value: input.adapterKey },
			{
				key: "timestamp",
				operator: "<",
				value: new Date(
					Date.now() - constants.mediaAwaitingSyncInterval,
				).toISOString(),
			},
		],
		returning: ["key"],
	});
	if (claimed.error) return claimed;
	if (!claimed.data) return { error: undefined, data: undefined };

	return deletePendingUpload(context, input);
};

export const deleteAwaitingSyncMediaJob = defineJob({
	key: "core:delete-unsynced-media",
	version: 1,
	input,
	//* a cleanup that fails keeps the pending row, so the next attempt can find it
	transaction: true,
	handler: async (args) => {
		const result = await deleteAwaitingSync(args);
		if (result.error) throw new LucidError(result.error);
	},
	describe: ({ input: { key } }) => ({ key }),
});
