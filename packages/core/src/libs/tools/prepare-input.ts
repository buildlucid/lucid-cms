import constants from "../../constants/constants.js";
import {
	isJsonObject,
	type JsonValue,
} from "../../utils/helpers/is-json-object.js";
import runHandler from "../../utils/services/run-handler.js";
import type { ServiceContext } from "../../utils/services/types.js";
import logger from "../logger/index.js";
import describeIssues from "../standard-schema/describe-issues.js";
import type { StandardSchemaV1 } from "../standard-schema/types.js";
import validateSchema from "../standard-schema/validate-schema.js";
import createToolkit from "../toolkit/create-toolkit.js";
import describeErrorDetails from "./describe-error-details.js";
import parseWithoutRejectedNulls from "./parse-without-rejected-nulls.js";
import { coreToolWidgets } from "./registry.js";
import type {
	AgentToolResult,
	McpToolResult,
	ToolHandler,
	ToolPreparationResult,
	ToolRunResult,
	ToolSchema,
} from "./types.js";

type ResultCheck<Result, Checked> = (
	result: Result,
	context: ServiceContext,
) => Promise<ToolRunResult<Checked>>;

/** Checks a handler's result. Only Lucid's own tools may show the reserved widgets listed for their key. */
export const checkToolResult =
	(tool: { key: string; output: ToolSchema; core: boolean }) =>
	async <Result extends AgentToolResult<unknown> | McpToolResult<unknown>>(
		result: Result,
		context: ServiceContext,
	): Promise<ToolRunResult<Result & { output: Record<string, JsonValue> }>> => {
		const reservedKeys = tool.core ? (coreToolWidgets.get(tool.key) ?? []) : [];
		const output = await validateSchema(tool.output, result.output);
		if (output.issues || !isJsonObject(output.value)) {
			logger.error({
				event: "tools.output.invalid",
				message: `Tool ${tool.key} returned invalid output`,
				error: new Error(
					output.issues
						? describeIssues(output.issues)
						: "Output is not lossless JSON",
				),
			});

			return {
				type: "failed",
				message: context.translate("server:core.tools.output.invalid"),
			};
		}

		if (
			result.widgets?.some(
				(widget) =>
					!widget.key ||
					(widget.key.startsWith(constants.agent.widgets.reservedPrefix) &&
						!reservedKeys.includes(widget.key)) ||
					!Number.isInteger(widget.version) ||
					widget.version < 1 ||
					!isJsonObject(widget.data),
			)
		) {
			return {
				type: "failed",
				message: context.translate("server:core.tools.widget.invalid"),
			};
		}

		return { type: "success", data: { ...result, output: output.value } };
	};

/** Validates input, then runs the handler and checks its result, retaining the target's execution and result types. */
const prepareToolInput = async <
	Input extends ToolSchema,
	Execution,
	Result,
	Checked,
	Requirement,
>(
	options: {
		key: string;
		input: Input;
		requirements?: (props: {
			input: StandardSchemaV1.InferOutput<Input>;
		}) => readonly Requirement[];
		handler: ToolHandler<
			StandardSchemaV1.InferOutput<Input>,
			Result,
			Execution
		>;
		checkResult: ResultCheck<Result, Checked>;
	},
	input: unknown,
): Promise<ToolPreparationResult<Execution, Checked, Requirement>> => {
	const parsedInput = await parseWithoutRejectedNulls(options.input, input);
	if (parsedInput.issues) {
		return {
			type: "invalid-input",
			message: describeIssues(parsedInput.issues),
		};
	}

	return {
		type: "ready",
		data: {
			requirements: options.requirements?.({ input: parsedInput.value }) ?? [],
			run: async ({ context, execution }) => {
				const result = await runHandler(() =>
					options.handler({
						context,
						input: parsedInput.value,
						execution,
						toolkit: createToolkit(context),
					}),
				);
				if (result.error) {
					const clientError =
						result.error.status !== undefined && result.error.status < 500;

					if (!clientError) {
						logger.error({
							event: "tools.execution.failed",
							message: `Tool ${options.key} returned an error`,
							error: result.error,
						});
					}

					return {
						type: "failed",
						message: clientError
							? [
									context.translate(result.error.message) ||
										context.translate("server:core.tools.failed"),
									...(result.error.issues
										? [describeIssues(result.error.issues)]
										: []),
									...describeErrorDetails(context, result.error),
								].join("\n")
							: context.translate("server:core.tools.failed"),
					};
				}

				return options.checkResult(result.data, context);
			},
		},
	};
};

export default prepareToolInput;
