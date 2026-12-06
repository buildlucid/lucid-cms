import { copy } from "../../../../libs/i18n/index.js";
import { Permissions } from "../../../../libs/permission/definitions.js";
import { defineCoreTool } from "../../../../libs/tools/define-tool.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import runSchedule from "./handler.js";
import { inputSchema, outputSchema } from "./schema.js";

export const runJobScheduleAgentTool = () =>
	defineCoreTool({
		key: "lucid_jobs_run_schedule",
		label: copy("admin:core.tools.lucid_jobs_run_schedule.label"),
		description:
			"Queue a registered job schedule to run now instead of waiting for its next cron time, eg. a nightly clean-up the person wants done today. Schedules that skip overlapping runs refuse while one is still running. Only run schedules the person asked you to.",
		input: inputSchema,
		output: outputSchema,
		agent: {
			permissions: [Permissions.JobsRun],
			requiresConfirmation: true,
			describe: ({ input }) =>
				copy("admin:core.tools.lucid_jobs_run_schedule.describe", {
					data: { schedule: input.scheduleKey },
				}),
		},
		handler: async ({ context, input, execution }) => {
			const { principal } = execution.authority;
			const result = await serviceWrapper(runSchedule, { transaction: true })(
				context,
				{
					...input,
					userId: principal.type === "user" ? principal.userId : null,
				},
			);
			if (result.error) throw new LucidError(result.error);

			return {
				output: result.data.output,
				summary: copy("admin:core.tools.lucid_jobs_run_schedule.summary", {
					data: { schedule: input.scheduleKey },
				}),
			};
		},
	}).agent;
