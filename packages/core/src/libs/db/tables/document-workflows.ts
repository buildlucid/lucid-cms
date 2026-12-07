import type { Generated } from "kysely";
import z from "zod";
import type { TimestampImmutable, TimestampMutable } from "../types.js";
import defineCoreTable from "./define-core-table.js";

export const documentWorkflowsTable = defineCoreTable(
	"lucid_document_workflows",
	() => ({
		columns: {
			id: {
				schema: z.number(),
				type: "primary",
			},
			collection_key: {
				schema: z.string(),
				type: "text",
			},
			document_id: {
				schema: z.number(),
				type: "integer",
			},
			version_id: {
				schema: z.number().nullable(),
				type: "integer",
			},
			stage_key: {
				schema: z.string(),
				type: "text",
			},
			created_by: {
				schema: z.number().nullable(),
				type: "integer",
			},
			updated_by: {
				schema: z.number().nullable(),
				type: "integer",
			},
			created_at: {
				schema: z.union([z.string(), z.date()]),
				type: "timestamp",
			},
			updated_at: {
				schema: z.union([z.string(), z.date()]).nullable(),
				type: "timestamp",
			},
		},
	}),
);

export interface LucidDocumentWorkflows {
	id: Generated<number>;
	collection_key: string;
	document_id: number;
	/** Null for latest, otherwise the request proposal it belongs to. */
	version_id: number | null;
	stage_key: string;
	created_by: number | null;
	updated_by: number | null;
	created_at: TimestampImmutable;
	updated_at: TimestampMutable;
}
