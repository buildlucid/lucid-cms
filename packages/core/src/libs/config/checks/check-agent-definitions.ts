import z from "zod";
import constants from "../../../constants/constants.js";
import {
	agentRoutineConversationModeSchema,
	routineToolSettingsSchema,
} from "../../../schemas/agent.js";
import type { ResolvedLucidConfig } from "../../../types/config.js";
import {
	aiModelConfigSchema,
	aiModelSelectionSchema,
} from "../../agent/model-selection.js";
import nextRoutineOccurrence from "../../agent/next-routine-occurrence.js";
import { isRoutineDefinition } from "../../agent/registry.js";
import type { AgentFeatures } from "../../agent/types.js";
import { contentEventsSchema } from "../../events/content-events.js";
import { resolvedAdminCopySchema, writtenCopyText } from "../../i18n/copy.js";

const featuresSchema = z
	.object({
		media: z
			.object({
				upload: z.boolean(),
				addToLibrary: z.boolean(),
				attach: z.boolean(),
				analyze: z.boolean(),
				readFile: z.boolean(),
				generate: z.object({ image: z.boolean(), audio: z.boolean() }).strict(),
			})
			.strict(),
		documents: z.object({ attach: z.boolean() }).strict(),
		requests: z.object({ attach: z.boolean() }).strict(),
		builder: z.object({ read: z.boolean(), edit: z.boolean() }).strict(),
		memory: z.object({ read: z.boolean(), save: z.boolean() }).strict(),
		web: z
			.object({
				search: z.boolean(),
				read: z.boolean(),
				allowedDomains: z.array(z.string()).optional(),
			})
			.strict(),
		subagents: z
			.object({
				enabled: z.boolean(),
				agents: z.array(z.string()).readonly().optional(),
			})
			.strict(),
	})
	.strict() satisfies z.ZodType<AgentFeatures>;

//* keys appear in permission keys, so they use the shared kebab-case key format
const keyFormat = constants.formats.key;
const suggestionSchema = z
	.object({
		label: resolvedAdminCopySchema,
		description: resolvedAdminCopySchema,
		message: resolvedAdminCopySchema,
	})
	.strict();
const detailsSchema = z.object({
	label: resolvedAdminCopySchema,
	description: resolvedAdminCopySchema,
});

/** Checks agent and routine keys, details and schedules at config time. */
const checkAgentDefinitions = (config: {
	ai: Pick<ResolvedLucidConfig["ai"], "agents">;
}) => {
	const keys = new Set<string>();

	for (const agent of config.ai.agents) {
		if (agent.key.length > 64 || !keyFormat.pattern.test(agent.key)) {
			throw new Error(`Invalid agent key "${agent.key}". ${keyFormat.hint}`);
		}

		if (keys.has(agent.key)) {
			throw new Error(`Agent "${agent.key}" is registered more than once.`);
		}
		keys.add(agent.key);

		const details = detailsSchema.safeParse(agent);
		if (
			!details.success ||
			writtenCopyText(details.data.label)?.trim() === "" ||
			writtenCopyText(details.data.description)?.trim() === ""
		) {
			throw new Error(`Agent "${agent.key}" needs a label and description.`);
		}

		const suggestions = z.array(suggestionSchema).safeParse(agent.suggestions);
		if (!suggestions.success) {
			throw new Error(
				`Agent "${agent.key}" has invalid suggestions: ${z.prettifyError(suggestions.error)}`,
			);
		}

		for (const [index, suggestion] of suggestions.data.entries()) {
			for (const [field, copy] of Object.entries(suggestion)) {
				const value = writtenCopyText(copy);
				if (value !== undefined && !value.trim()) {
					throw new Error(
						`Agent "${agent.key}" suggestion ${index + 1} needs a ${field}.`,
					);
				}
				if (field === "message" && value && value.length > 20_000) {
					throw new Error(
						`Agent "${agent.key}" suggestion ${index + 1} message must be at most 20000 characters.`,
					);
				}
			}
		}

		const features = featuresSchema.safeParse(agent.features);
		if (!features.success) {
			throw new Error(
				`Agent "${agent.key}" has invalid features: ${z.prettifyError(features.error)}`,
			);
		}

		if (features.data.builder.edit && !features.data.builder.read) {
			throw new Error(
				`Agent "${agent.key}" turns on features.builder.edit without features.builder.read, which editing needs.`,
			);
		}

		const models = aiModelConfigSchema.optional().safeParse(agent.models);
		if (!models.success) {
			throw new Error(
				`Agent "${agent.key}" has invalid models: ${z.prettifyError(models.error)}`,
			);
		}

		const routineKeys = new Set<string>();

		for (const routine of agent.routines) {
			if (!isRoutineDefinition(routine)) {
				throw new Error(
					`Agent "${agent.key}" routines must be created with defineRoutine.`,
				);
			}

			const fullKey = `${agent.key}:${routine.key}`;
			const conversationMode = agentRoutineConversationModeSchema.safeParse(
				routine.conversationMode,
			);
			if (!conversationMode.success) {
				throw new Error(
					`Routine "${fullKey}" has an invalid conversation mode: ${z.prettifyError(conversationMode.error)}`,
				);
			}
			const model = aiModelSelectionSchema.optional().safeParse(routine.model);
			if (!model.success) {
				throw new Error(
					`Routine "${fullKey}" has an invalid model: ${z.prettifyError(model.error)}`,
				);
			}

			const available = agent.models?.available;
			if (
				routine.model &&
				available &&
				!available.includes(routine.model.modelId)
			) {
				throw new Error(
					`Routine "${fullKey}" uses model "${routine.model.modelId}", which is not in its agent's available models.`,
				);
			}

			const toolSettings = routineToolSettingsSchema.safeParse(
				routine.toolSettings,
			);
			const tools = agent.tools;
			if (
				!toolSettings.success ||
				Object.keys(toolSettings.data).some(
					(key) => !tools.some((tool) => tool.key === key),
				)
			) {
				throw new Error(
					`Routine "${fullKey}" toolSettings must name tools available to its agent and only set "requiresConfirmation" to a boolean.`,
				);
			}

			if (routine.key.length > 64 || !keyFormat.pattern.test(routine.key)) {
				throw new Error(`Invalid routine key "${fullKey}". ${keyFormat.hint}`);
			}

			if (routineKeys.has(routine.key)) {
				throw new Error(`Routine "${fullKey}" is registered more than once.`);
			}

			routineKeys.add(routine.key);

			const label = resolvedAdminCopySchema.safeParse(routine.label);
			const labelText = label.success ? writtenCopyText(label.data) : "";
			if (
				labelText?.trim() === "" ||
				(labelText?.length ?? 0) > 255 ||
				!routine.instructions ||
				routine.instructions.length > 20_000
			) {
				throw new Error(
					`Routine "${fullKey}" needs a label of up to 255 characters and instructions of up to 20000 characters.`,
				);
			}

			if (routine.schedule && nextRoutineOccurrence(routine.schedule).error) {
				throw new Error(`Routine "${fullKey}" has an invalid schedule.`);
			}

			const events = contentEventsSchema.safeParse(routine.events);
			if (!events.success) {
				throw new Error(
					`Routine "${fullKey}" has invalid events: ${z.prettifyError(events.error)}`,
				);
			}
			if (!routine.schedule && events.data.length === 0) {
				throw new Error(
					`Routine "${fullKey}" needs a schedule or at least one event.`,
				);
			}
		}
	}

	//* checked once every key is known, since agents can name agents registered after them
	for (const agent of config.ai.agents) {
		const unknown = agent.features.subagents.agents?.find(
			(key) => !keys.has(key),
		);
		if (unknown) {
			throw new Error(
				`Agent "${agent.key}" lists sub-agent "${unknown}" in features.subagents, which is not a registered agent.`,
			);
		}
	}
};

export default checkAgentDefinitions;
