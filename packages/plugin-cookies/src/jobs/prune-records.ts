import { defineJob, LucidError } from "@lucidcms/core";
import z from "zod";
import { RECORDS_TABLE } from "../constants.js";
import type { ConsentRecordsTables } from "../services/records/tables.js";

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Deletes consent records older than the retention period, once a day. Still runs while
 * recording is paused with `enabled: false`, so records already made expire as promised.
 */
const pruneRecords = (retentionDays: number) =>
	defineJob({
		key: "cookies:prune-records",
		version: 1,
		input: z.null(),
		schedules: [{ key: "daily", cron: "0 3 * * *", input: null }],
		handler: async ({ context }) => {
			const cutoff = new Date(
				Date.now() - retentionDays * DAY_MS,
			).toISOString();
			const query = context.db.kysely
				.$extendTables<ConsentRecordsTables>()
				.deleteFrom(RECORDS_TABLE)
				.where("created_at", "<", cutoff);

			const pruned = await context.db
				.query("cookies.records.prune", () => query)
				.many();
			if (pruned.error) throw new LucidError(pruned.error);
		},
	});

export default pruneRecords;
