import {
	copy,
	defineRoute,
	formatAPIResponse,
	LucidError,
	middleware,
	openAPI,
	serviceWrapper,
	z,
} from "@lucidcms/core";
import {
	EXPORT_PATH,
	EXPORT_RATE_LIMIT,
	EXPORT_RATE_LIMIT_WINDOW_MS,
	SETTINGS_READ_PERMISSION,
} from "../constants.js";
import { exportRecordsSchema } from "../schema/records.js";
import exportRecords from "../services/records/export-records.js";

/** The admin route people who can read the settings export consent records from, as a CSV file. */
const exportRoute = () =>
	defineRoute({
		method: "get",
		path: EXPORT_PATH,
		schema: exportRecordsSchema,
		middleware: [
			middleware.authenticate(),
			middleware.rateLimiter({
				mode: "user",
				scope: "cookies-records-export",
				limit: EXPORT_RATE_LIMIT,
				windowMs: EXPORT_RATE_LIMIT_WINDOW_MS,
			}),
			middleware.permissions([SETTINGS_READ_PERMISSION]),
		],
		openAPI: {
			description:
				"Returns the decisions recorded in the last `days` days as CSV, oldest first, with a column per category.",
			tags: ["cookies-plugin"],
			summary: "Export Consent Records",
			responses: openAPI.responses({
				dataSchema: z.toJSONSchema(exportRecordsSchema.response),
			}),
		},
		handler: async ({ hono, context, input }) => {
			const csv = await serviceWrapper(exportRecords, {
				transaction: false,
				defaultError: {
					type: "basic",
					name: copy("server:plugin.cookies.export.error.name"),
					message: copy("server:plugin.cookies.export.error.message"),
				},
			})(context, { days: input.query.days });
			if (csv.error) throw new LucidError(csv.error);

			return hono.json(
				formatAPIResponse(hono, {
					data: { fileName: "consent-records.csv", csv: csv.data },
				}),
			);
		},
	});

export default exportRoute;
