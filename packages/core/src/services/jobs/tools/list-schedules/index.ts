import { copy } from "../../../../libs/i18n/index.js";
import { Permissions } from "../../../../libs/permission/definitions.js";
import { defineCoreTool } from "../../../../libs/tools/define-tool.js";
import { LucidError } from "../../../../utils/errors/index.js";
import listSchedules from "./handler.js";
import { inputSchema, outputSchema } from "./schema.js";

export const listJobSchedulesAgentTool = () =>
	defineCoreTool({
		key: "lucid_jobs_list_schedules",
		label: copy("admin:core.tools.lucid_jobs_list_schedules.label"),
		description:
			"List the registered job schedules with their cron expression, whether they are active or paused, when they next run and how their last run went. Run one early with lucid_jobs_run_schedule.",
		input: inputSchema,
		output: outputSchema,
		readOnly: true,
		agent: {
			permissions: [Permissions.JobsRead],
			parallelSafe: true,
		},
		handler: async ({ context, input }) => {
			const result = await listSchedules(context, { input });
			if (result.error) throw new LucidError(result.error);

			const count = result.data.output.pagination.count;
			return {
				output: result.data.output,
				summary: copy(
					count === 1
						? "admin:core.tools.lucid_jobs_list_schedules.summary.one"
						: "admin:core.tools.lucid_jobs_list_schedules.summary",
					{ data: { count } },
				),
			};
		},
	}).agent;
