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

	/**
	 * Claims a variant before upload. Its ISO `createdAt` identifies the claim and lets stale claims
	 * expire. Returns no row if the variant is already claimed.
	 */
	async createIfMissing(props: {
		key: string;
		mediaKey: string;
		adapterKey: string;
		fileSize: number;
		createdAt: string;
	}) {
		const query = this.db
			.insertInto("lucid_processed_images")
			.values({
				key: props.key,
				media_key: props.mediaKey,
				storage_adapter_key: props.adapterKey,
				file_size: props.fileSize,
				created_at: props.createdAt,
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
