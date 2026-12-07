import z from "zod";
import { LucidError } from "../../../utils/errors/index.js";
import describeIssues from "../../standard-schema/describe-issues.js";
import validateSchema from "../../standard-schema/validate-schema.js";
import createToolkit from "../../toolkit/create-toolkit.js";
import createTaskServiceContext from "./create-task-service-context.js";
import defineRuntimeTask from "./define-runtime-task.js";

/** Runs one of a plugin's `tasks` for its CLI commands, with a service context and toolkit. */
const pluginTask = defineRuntimeTask({
	input: z.object({
		pluginKey: z.string(),
		taskKey: z.string(),
		input: z.unknown(),
	}),
	run: async (context, input) => {
		const task = context.host.config.plugins.find(
			(plugin) => plugin.key === input.pluginKey,
		)?.tasks?.[input.taskKey];
		if (!task) {
			throw new LucidError({
				message: `The "${input.pluginKey}" plugin has no "${input.taskKey}" task.`,
			});
		}

		const taskInput = await validateSchema(task.input, input.input);
		if (taskInput.issues) {
			throw new LucidError({
				status: 400,
				message: `The "${input.pluginKey}" plugin's "${input.taskKey}" task was given invalid input. ${describeIssues(taskInput.issues)}`,
				issues: taskInput.issues,
			});
		}

		const serviceContext = createTaskServiceContext(
			context,
			await context.connect(),
		);

		return task.run({
			context: serviceContext,
			toolkit: createToolkit(serviceContext),
			input: taskInput.value,
		});
	},
});

export default pluginTask;
