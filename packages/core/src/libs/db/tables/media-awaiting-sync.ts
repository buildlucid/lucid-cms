import z from "zod";
import type { BooleanInt, TimestampImmutable } from "../types.js";
import defineCoreTable from "./define-core-table.js";

export const mediaAwaitingSyncTable = defineCoreTable(
	"lucid_media_awaiting_sync",
	(adapter) => ({
		columns: {
			key: {
				schema: z.string(),
				type: "text",
			},
			adapter_key: {
				schema: z.string(),
				type: "text",
			},
			public: {
				schema: z.union([
					z.literal(adapter.config.defaults.boolean.true),
					z.literal(adapter.config.defaults.boolean.false),
				]),
				type: "boolean",
			},
			timestamp: {
				schema: z.union([z.string(), z.date()]),
				type: "timestamp",
			},
		},
	}),
);

export interface LucidMediaAwaitingSync {
	key: string;
	adapter_key: string;
	public: BooleanInt;
	timestamp: TimestampImmutable;
}
