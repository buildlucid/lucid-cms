import { sql } from "kysely";
import type { LucidDatabase } from "../db/client/index.js";
import { processedImagesTable } from "../db/tables/processed-images.js";
import StaticRepository from "./parents/static-repository.js";

export default class ProcessedImagesRepository extends StaticRepository<"lucid_processed_images"> {
	constructor(db: LucidDatabase) {
		super(db, processedImagesTable);
	}

	// ----------------------------------------
	// creates

	/** Records a stored variant. Returns nothing when another request stored the same variant first. */
	async createIfMissing(props: {
		key: string;
		mediaKey: string;
		fileSize: number;
	}) {
		const query = this.db
			.insertInto("lucid_processed_images")
			.values({
				key: props.key,
				media_key: props.mediaKey,
				file_size: props.fileSize,
			})
			.onConflict((conflict) => conflict.column("key").doNothing())
			.returning("key");

		const exec = await this.executeQuery(() => query.executeTakeFirst(), {
			method: "createIfMissing",
		});
		return exec.response;
	}

	// ----------------------------------------
	// queries
	async sumFileSize() {
		const query = this.db
			.selectFrom("lucid_processed_images")
			.select(sql<string | number>`COALESCE(SUM(file_size), 0)`.as("total"));

		const exec = await this.executeQuery(
			() =>
				query.executeTakeFirst() as Promise<
					{ total: string | number | null } | undefined
				>,
			{
				method: "sumFileSize",
			},
		);
		if (exec.response.error) return exec.response;

		return {
			error: undefined,
			data: Number(exec.response.data?.total ?? 0),
		};
	}
}
