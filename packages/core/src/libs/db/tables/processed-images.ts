import z from "zod";
import { defineTable } from "../client/table/definition.js";
import type { TimestampImmutable } from "../types.js";

export const processedImagesTable = defineTable(
	"lucid_processed_images",
	() => ({
		columns: {
			key: {
				schema: z.string(),
				type: "text",
			},
			media_key: {
				schema: z.string(),
				type: "text",
			},
			storage_adapter_key: {
				schema: z.string(),
				type: "text",
			},
			file_size: {
				schema: z.number(),
				type: "bigint",
			},
			created_at: {
				schema: z.union([z.string(), z.date()]).nullable(),
				type: "timestamp",
			},
		},
	}),
);

export interface LucidProcessedImages {
	key: string;
	media_key: string | null;
	storage_adapter_key: string;
	file_size: number;
	created_at: TimestampImmutable;
}
