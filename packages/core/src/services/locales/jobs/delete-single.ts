import z from "zod";
import defineJob from "../../../libs/jobs/define-job.js";
import type { JobService } from "../../../libs/jobs/types.js";
import cacheKeys from "../../../libs/kv/cache-keys.js";
import {
	DocumentReferencesRepository,
	LocalesRepository,
} from "../../../libs/repositories/index.js";
import { LucidError } from "../../../utils/errors/index.js";

const input = z.object({ localeCode: z.string().min(1) });

/** Purges an expired locale and its references. Rechecks removal under lock in case sync restored it. */
const deleteLocale: JobService<z.infer<typeof input>> = async ({
	context,
	input,
}) => {
	const Locales = new LocalesRepository(context.db);

	const lockRes = await Locales.lockForUpdate({ code: input.localeCode });
	if (lockRes.error) return lockRes;

	const expiredRes = await Locales.selectSingle({
		select: ["code"],
		where: [
			{ key: "code", operator: "=", value: input.localeCode },
			{
				key: "is_deleted",
				operator: "=",
				value: context.config.db.getDefault("boolean", "true"),
			},
			{
				key: "is_deleted_at",
				operator: "<",
				value: new Date(
					Date.now() -
						context.config.retention.removedLocales * 24 * 60 * 60 * 1000,
				).toISOString(),
			},
		],
	});
	if (expiredRes.error) return expiredRes;
	if (!expiredRes.data) return { error: undefined, data: undefined };

	const deleteRes = await Locales.deleteSingle({
		where: [
			{
				key: "code",
				operator: "=",
				value: input.localeCode,
			},
		],
		returning: ["code"],
		validation: {
			enabled: true,
		},
	});
	if (deleteRes.error) return deleteRes;

	const DocumentReferences = new DocumentReferencesRepository(context.db);

	const removedReferences = await DocumentReferences.deleteByLocale({
		locale: input.localeCode,
	});
	if (removedReferences.error) return removedReferences;

	await context.db.afterCommit(() =>
		context.kv.delete(context, {
			key: cacheKeys.http.static.contentLocales,
			hash: true,
		}),
	);

	return {
		error: undefined,
		data: undefined,
	};
};

export const deleteLocaleJob = defineJob({
	key: "core:delete-locale",
	version: 1,
	input,
	//* Roll back the purge if reference cleanup fails so it can retry.
	transaction: true,
	handler: async (args) => {
		const result = await deleteLocale(args);
		if (result.error) throw new LucidError(result.error);
	},
	describe: ({ input: { localeCode } }) => ({ localeCode }),
});
