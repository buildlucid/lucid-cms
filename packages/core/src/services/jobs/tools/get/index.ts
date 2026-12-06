import { copy } from "../../../../libs/i18n/index.js";
import { Permissions } from "../../../../libs/permission/definitions.js";
import { defineCoreTool } from "../../../../libs/tools/define-tool.js";
import { LucidError } from "../../../../utils/errors/index.js";
import getJob from "./handler.js";
import { inputSchema, outputSchema } from "./schema.js";

export const getJobAgentTool = () =>
	defineCoreTool({
		key: "lucid_jobs_get",
		label: copy("admin:core.tools.lucid_jobs_get.label"),
		description:
			"Read one background job by its job ID, including its display data, error message and stack trace. Use it to follow up on a job another tool queued.",
		input: inputSchema,
		output: outputSchema,
		readOnly: true,
		agent: {
			permissions: [Permissions.JobsRead],
			parallelSafe: true,
		},
		handler: async ({ context, input }) => {
			const result = await getJob(context, { input });
			if (result.error) throw new LucidError(result.error);

			return {
				output: result.data.output,
				summary: copy("admin:core.tools.lucid_jobs_get.summary", {
					data: { id: input.jobId },
				}),
			};
		},
	}).agent;
