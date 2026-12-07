import type { AgentRunnerToolKey } from "@lucidcms/types";
import type z from "zod";
import runnerTools from "../../../../libs/agent/runner-tools.js";
import describeIssues from "../../../../libs/standard-schema/describe-issues.js";
import { toolFailure } from "../tool-outcome.js";
import ask from "./ask.js";
import finish from "./finish.js";
import history from "./history.js";
import previewMedia from "./preview-media.js";
import progress from "./progress.js";
import references from "./references.js";
import registerReferences from "./register-references.js";
import removeReference from "./remove-reference.js";
import skill from "./skill.js";
import type { RunnerToolHandler, RunnerToolInputHandler } from "./types.js";

/** Parses a call's input with the tool's schema, telling the model what to fix when it is invalid. */
const withInput =
	<Input extends z.ZodType>(
		tool: { input: Input },
		handler: RunnerToolInputHandler<{ input: Input }>,
	): RunnerToolHandler =>
	async (context, props) => {
		const input = await tool.input.safeParseAsync(props.call.input);
		if (!input.success) return toolFailure(describeIssues(input.error.issues));

		return handler(context, { ...props, input: input.data });
	};

export const runnerToolHandlers: ReadonlyMap<string, RunnerToolHandler> =
	new Map(
		Object.entries({
			[runnerTools.previewMedia.key]: withInput(
				runnerTools.previewMedia,
				previewMedia,
			),
			[runnerTools.ask.key]: withInput(runnerTools.ask, ask),
			[runnerTools.references.key]: withInput(
				runnerTools.references,
				references,
			),
			[runnerTools.registerReferences.key]: withInput(
				runnerTools.registerReferences,
				registerReferences,
			),
			[runnerTools.removeReference.key]: withInput(
				runnerTools.removeReference,
				removeReference,
			),
			[runnerTools.progress.key]: withInput(runnerTools.progress, progress),
			[runnerTools.history.key]: withInput(runnerTools.history, history),
			[runnerTools.skill.key]: withInput(runnerTools.skill, skill),
			[runnerTools.finish.key]: withInput(runnerTools.finish, finish),
		} satisfies Record<AgentRunnerToolKey, RunnerToolHandler>),
	);

export type * from "./types.js";
