import { copy } from "../../../../libs/i18n/index.js";
import { Permissions } from "../../../../libs/permission/definitions.js";
import { defineCoreTool } from "../../../../libs/tools/define-tool.js";
import { LucidError } from "../../../../utils/errors/index.js";
import findJobs from "./handler.js";
import { inputSchema, outputSchema } from "./schema.js";

export const findJobsAgentTool = () =>
	defineCoreTool({
		key: "lucid_jobs_find",
		label: copy("admin:core.tools.lucid_jobs_find.label"),
		description:
			"Find background jobs, eg. to check whether a request completed, an email sent or a schedule ran, or to list failures. Returns each job's status, attempts and error message. Read one with lucid_jobs_get for its stack trace.",
		input: inputSchema,
		output: outputSchema,
		readOnly: true,
		agent: {
			permissions: [Permissions.JobsRead],
			parallelSafe: true,
		},
		handler: async ({ context, input }) => {
			const result = await findJobs(context, { input });
			if (result.error) throw new LucidError(result.error);

			const count = result.data.output.pagination.count;
			return {
				output: result.data.output,
				summary: copy(
					count === 1
						? "admin:core.tools.lucid_jobs_find.summary.one"
						: "admin:core.tools.lucid_jobs_find.summary",
					{ data: { count } },
				),
			};
		},
	}).agent;
