import { copy } from "@lucidcms/core";
import type { ServiceFn } from "@lucidcms/core/types";
import z from "zod";
import {
	EXPORT_PAGE_SIZE,
	MAX_EXPORT_RECORDS,
	RECORDS_TABLE,
} from "../../constants.js";
import type { ConsentRecordsTables } from "./tables.js";
import toCsv from "./to-csv.js";

const DAY_MS = 24 * 60 * 60 * 1000;

const rowSchema = z.object({
	event_id: z.string(),
	consent_id: z.string(),
	created_at: z.string(),
	action: z.string(),
	choices: z.string(),
	policy: z.string(),
});

/** Reads a column's stored JSON, or undefined when it isn't JSON. */
const readJson = (value: string): unknown => {
	try {
		return JSON.parse(value);
	} catch {
		return undefined;
	}
};

const choicesSchema = z.record(z.string(), z.boolean()).catch({});

/** The parts of a record's policy snapshot the export names. */
const policySchema = z
	.object({
		consentVersion: z.string(),
		locale: z.string().nullable(),
		version: z.string(),
	})
	.catch({ consentVersion: "", locale: null, version: "" });

/**
 * Exports recent consent decisions as CSV, oldest first, with policy details and a column per
 * category. Reads records in pages and rejects exports above the row limit.
 */
const exportRecords: ServiceFn<[{ days: number }], string> = async (
	context,
	data,
) => {
	const since = new Date(Date.now() - data.days * DAY_MS).toISOString();
	const categories = new Set<string>();
	const records: Array<{
		cells: string[];
		choices: Record<string, boolean>;
	}> = [];
	let after: { createdAt: string; eventId: string } | null = null;

	while (true) {
		const last = after;
		let query = context.db.kysely
			.$extendTables<ConsentRecordsTables>()
			.selectFrom(RECORDS_TABLE)
			.select([
				"event_id",
				"consent_id",
				"created_at",
				"action",
				"choices",
				"policy",
			])
			.where("created_at", ">=", since)
			.orderBy("created_at")
			.orderBy("event_id")
			.limit(EXPORT_PAGE_SIZE);
		if (last !== null) {
			//* records made in the same moment are told apart by their ID
			query = query.where((eb) =>
				eb.or([
					eb("created_at", ">", last.createdAt),
					eb.and([
						eb("created_at", "=", last.createdAt),
						eb("event_id", ">", last.eventId),
					]),
				]),
			);
		}
		const page = await context.db
			.query("cookies.records.export", () => query)
			.many({ schema: rowSchema });
		if (page.error) return page;

		for (const row of page.data) {
			const choices = choicesSchema.parse(readJson(row.choices));
			const policy = policySchema.parse(readJson(row.policy));
			for (const category of Object.keys(choices)) categories.add(category);
			records.push({
				cells: [
					row.created_at,
					row.consent_id,
					row.action,
					policy.consentVersion,
					policy.locale ?? "",
					policy.version,
				],
				choices,
			});
		}
		if (records.length > MAX_EXPORT_RECORDS) {
			return {
				error: {
					type: "basic",
					status: 400,
					message: copy("server:plugin.cookies.export.too-many", {
						data: { limit: MAX_EXPORT_RECORDS },
					}),
				},
				data: undefined,
			};
		}

		const final = page.data.at(-1);
		if (page.data.length < EXPORT_PAGE_SIZE || final === undefined) break;
		after = { createdAt: final.created_at, eventId: final.event_id };
	}

	const columns = [...categories];
	return {
		error: undefined,
		data: toCsv([
			[
				"Recorded",
				"Consent ID",
				"Action",
				"Consent version",
				"Language",
				"Version",
				...columns,
			],
			...records.map((record) => [
				...record.cells,
				...columns.map((category) => {
					//* own keys only, as a category named like `constructor` would otherwise read as chosen
					if (!Object.hasOwn(record.choices, category)) return "";
					return record.choices[category] ? "yes" : "no";
				}),
			]),
		]),
	};
};

export default exportRecords;
