import { z } from "zod";
import constants from "../../constants/constants.js";
import { agentResourceSchema } from "../../schemas/agent-references.js";
import { agentInteractionPlacementSchema } from "../../schemas/agent.js";
import type { ResolvedLucidConfig } from "../../types/config.js";
import { LucidError } from "../../utils/errors/index.js";
import { isJsonObject } from "../../utils/helpers/is-json-object.js";
import type {
	ServiceContext,
	ServiceResponse,
} from "../../utils/services/types.js";
import { adminCopyInputSchema, copy, normalizeCopy } from "../i18n/index.js";
import logger from "../logger/index.js";
import describeIssues from "../standard-schema/describe-issues.js";
import type { StandardSchemaV1 } from "../standard-schema/types.js";
import validateSchemaSync from "../standard-schema/validate-schema-sync.js";
import validateSchema from "../standard-schema/validate-schema.js";
import prepareToolInput, { checkToolResult } from "./prepare-input.js";
import {
	toolDefinitionBase,
	toolDefinitionInternal,
} from "./tool-definition-internal.js";
import type {
	AgentToolDefinition,
	AgentToolInteraction,
	AgentToolInvocation,
	AgentToolPreparation,
	AgentToolProceed,
	AgentToolResult,
	DefineAgentToolOptions,
	DefineInteractiveAgentToolOptions,
	ToolHandler,
	ToolRunResult,
	ToolSchema,
} from "./types.js";

//* summaries and interaction titles are checked once translated
const copyTextSchema = z.string().trim().min(1).max(2000);
const changesSchema = z.array(agentResourceSchema).optional();

/**
 * Defines a tool that uses the agent run's authority.
 * @remarks Register it in `tools`. Interactions pause user runs. System runs omit tools that
 * require interaction. Only core tools may use the `lucid_` prefix or core widgets.
 */
function defineAgentTool<
	const Key extends string,
	Input extends ToolSchema,
	Output extends ToolSchema,
	Data extends StandardSchemaV1<unknown, Record<string, unknown>>,
	Response extends StandardSchemaV1<unknown, Record<string, unknown>>,
	Skippable extends boolean = false,
>(
	options: DefineInteractiveAgentToolOptions<
		Key,
		Input,
		Output,
		Data,
		Response,
		Skippable
	>,
	core?: boolean,
): AgentToolDefinition<Key>;
function defineAgentTool<
	const Key extends string,
	Input extends ToolSchema,
	Output extends ToolSchema,
>(
	options: DefineAgentToolOptions<Key, Input, Output>,
	core?: boolean,
): AgentToolDefinition<Key>;
function defineAgentTool<
	const Key extends string,
	Input extends ToolSchema,
	Output extends ToolSchema,
	Data extends StandardSchemaV1<unknown, Record<string, unknown>>,
	Response extends StandardSchemaV1<unknown, Record<string, unknown>>,
>(
	options:
		| DefineAgentToolOptions<Key, Input, Output>
		| DefineInteractiveAgentToolOptions<
				Key,
				Input,
				Output,
				Data,
				Response,
				boolean
		  >,
	core = false,
): AgentToolDefinition<Key> {
	//* the transcript always shows a label, so an unlabeled tool uses its key with spaces
	const label = normalizeCopy(
		options.label ?? options.key.replaceAll("_", " "),
	);
	const { describe, requiresConfirmation = false } = options;
	const definition = {
		...toolDefinitionBase(options),
		label,
		describe: (input: Record<string, unknown>) => {
			if (!describe) return label;
			//* Use the label when validation is async.
			const parsed = validateSchemaSync(options.input, input);
			return !parsed || parsed.issues
				? label
				: normalizeCopy(describe({ input: parsed.value }));
		},
		kind: "agent" as const,
		permissions: options.permissions,
		readOnly: options.readOnly ?? false,
		parallelSafe: options.parallelSafe ?? false,
		requiresConfirmation: requiresConfirmation !== false,
		capabilities: options.capabilities,
		available: options.available,
		outputVersion: options.outputVersion,
	};
	const confirms = (props: {
		input: Record<string, unknown>;
		config: ResolvedLucidConfig;
	}) => {
		if (typeof requiresConfirmation === "boolean") return requiresConfirmation;
		//* Require confirmation when validation is async.
		const parsed = validateSchemaSync(options.input, props.input);
		return (
			!parsed ||
			parsed.issues !== undefined ||
			requiresConfirmation({ input: parsed.value, config: props.config })
		);
	};
	const checkOutput = checkToolResult({ ...options, core });
	const checkInteraction = async (
		result: AgentToolInteraction<unknown>,
		context: ServiceContext,
	): Promise<ToolRunResult<AgentToolPreparation>> => {
		if (!("interaction" in options)) {
			logger.error({
				event: "tools.interaction.invalid",
				message: `Tool ${options.key} asked for input without defining an interaction`,
			});
			return {
				type: "failed",
				message: context.translate("server:core.tools.interaction.invalid"),
			};
		}

		const { data, title, placement } = result.interaction;
		const parsedPlacement =
			agentInteractionPlacementSchema.safeParse(placement);
		const parsedTitle = adminCopyInputSchema.safeParse(title);
		const titled =
			parsedTitle.success &&
			copyTextSchema.safeParse(context.translate(parsedTitle.data)).success;
		const parsedData = await validateSchema(options.interaction.data, data);
		//* Screen calls include document content and bypass the widget data size limit.
		const bounded =
			options.interaction.key === constants.agent.widgets.screen ||
			JSON.stringify(data).length <=
				constants.agent.limits.interactionDataChars;
		//* malformed interaction payloads violate the tool contract
		if (
			!parsedPlacement.success ||
			!parsedTitle.success ||
			!titled ||
			parsedData.issues ||
			!isJsonObject(data) ||
			!bounded
		) {
			logger.error({
				event: "tools.interaction.invalid",
				message: `Tool ${options.key} asked for input with an invalid interaction`,
				error:
					parsedPlacement.error ??
					parsedTitle.error ??
					(parsedData.issues
						? new Error(describeIssues(parsedData.issues))
						: undefined) ??
					new Error(
						!titled
							? "Interaction title must be 1 to 2000 characters once translated"
							: bounded
								? "Interaction data is not lossless JSON"
								: "Interaction data is too large",
					),
			});
			return {
				type: "failed",
				message: context.translate("server:core.tools.interaction.invalid"),
			};
		}

		return {
			type: "success",
			data: {
				interaction: {
					title: normalizeCopy(parsedTitle.data),
					placement: parsedPlacement.data,
					data,
				},
			},
		};
	};
	const checkResult = async (
		result:
			| AgentToolResult<unknown>
			| AgentToolInteraction<unknown>
			| AgentToolProceed,
		context: ServiceContext,
	): Promise<ToolRunResult<AgentToolPreparation>> => {
		if ("proceed" in result) {
			return "interaction" in options && options.interaction.skippable
				? { type: "success", data: { proceed: true } }
				: {
						type: "failed",
						message: context.translate("server:core.tools.interaction.invalid"),
					};
		}
		if (!("output" in result)) return checkInteraction(result, context);

		//* changes and the summary only shape the admin, so bad ones never fail a call whose work is done
		const changes = changesSchema.safeParse(result.changes);
		if (!changes.success) {
			logger.error({
				event: "tools.changes.invalid",
				message: `Tool ${options.key} returned invalid changes`,
				error: changes.error,
			});
		}
		const checked = {
			...result,
			changes: changes.success ? changes.data : undefined,
		};

		const summary = adminCopyInputSchema.safeParse(result.summary);
		if (
			summary.success &&
			copyTextSchema.safeParse(context.translate(summary.data)).success
		) {
			return checkOutput(
				{ ...checked, summary: normalizeCopy(summary.data) },
				context,
			);
		}

		logger.error({
			event: "tools.summary.invalid",
			message: `Tool ${options.key} returned an invalid summary`,
		});
		return checkOutput({ ...checked, summary: label }, context);
	};

	if (!("interaction" in options)) {
		return {
			...definition,
			[toolDefinitionInternal]: {
				core,
				requiresConfirmation: confirms,
				prepareInput: (input) =>
					prepareToolInput(
						{
							...options,
							requirements: options.inputPermissions,
							checkResult,
						},
						input,
					),
			},
		};
	}

	const { interaction } = options;

	/** Saved data and responses are parsed with the current schemas, so stale or forged choices are refused. */
	const parseInteraction = async (
		data: unknown,
		response: unknown,
	): ServiceResponse<{
		data: StandardSchemaV1.InferOutput<Data>;
		response: StandardSchemaV1.InferOutput<Response>;
	}> => {
		const parsedData = await validateSchema(interaction.data, data);
		if (parsedData.issues) {
			return {
				data: undefined,
				error: {
					type: "basic",
					status: 409,
					message: copy("server:agent.interaction.unavailable"),
				},
			};
		}

		const parsedResponse = await validateSchema(
			interaction.response({ data: parsedData.value }),
			response,
		);
		if (parsedResponse.issues) {
			return {
				data: undefined,
				error: {
					type: "basic",
					status: 400,
					message: copy("server:agent.interaction.invalid"),
				},
			};
		}

		return {
			error: undefined,
			data: { data: parsedData.value, response: parsedResponse.value },
		};
	};

	return {
		...definition,
		interaction: {
			key: interaction.key,
			version: interaction.version,
			skippable: interaction.skippable ?? false,
		},
		[toolDefinitionInternal]: {
			core,
			requiresConfirmation: confirms,
			prepareInput: (input) =>
				prepareToolInput(
					{
						...options,
						requirements: options.inputPermissions,
						handler: async ({
							execution: { answer, ...execution },
							...args
						}: Parameters<
							ToolHandler<
								StandardSchemaV1.InferOutput<Input>,
								unknown,
								AgentToolInvocation
							>
						>[0]) => {
							if (!answer && interaction.skippable) {
								return options.handler({
									...args,
									execution,
									data: undefined,
									response: undefined,
								});
							}

							const parsed = await parseInteraction(
								answer?.data,
								answer?.response,
							);
							if (parsed.error) throw new LucidError(parsed.error);

							return options.handler({ ...args, execution, ...parsed.data });
						},
						checkResult,
					},
					input,
				),
			interaction: {
				prepareInput: (input) =>
					prepareToolInput(
						{
							...options,
							requirements: options.inputPermissions,
							handler: interaction.prepare,
							checkResult,
						},
						input,
					),
				//* the raw response is saved, and the handler parses it again with the schemas current when it runs
				parseResponse: async (data, response) => {
					const parsed = await parseInteraction(data, response);
					if (parsed.error) return parsed;
					if (!isJsonObject(response)) {
						return {
							data: undefined,
							error: {
								type: "basic",
								status: 400,
								message: copy("server:agent.interaction.invalid"),
							},
						};
					}

					return { error: undefined, data: response };
				},
			},
		},
	};
}

export default defineAgentTool;
