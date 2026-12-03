import type {
	AiModel,
	AiModelCatalog,
	AiModelSelection,
	AiReasoningEffort,
} from "@types";

/** The effort a model runs with: the chosen one when it supports it, otherwise its default. */
export const effortFor = (model: AiModel, effort?: AiReasoningEffort | null) =>
	effort && model.reasoningEfforts.includes(effort)
		? effort
		: model.defaultReasoningEffort;

/** Finds a catalogue model by its current or retired ID. */
export const findModel = (
	catalog: AiModelCatalog | undefined,
	modelId?: string | null,
) =>
	modelId
		? catalog?.models.find(
				(model) => model.id === modelId || model.replaces?.includes(modelId),
			)
		: undefined;

/** Finds a selection's model in the catalogue, with the effort it runs with. The model is undefined when it isn't offered. */
export const resolveModelSelection = (
	catalog: AiModelCatalog | undefined,
	selection?: AiModelSelection | null,
) => {
	const model = findModel(catalog, selection?.modelId);
	return {
		model,
		effort: model ? effortFor(model, selection?.reasoningEffort) : null,
	};
};

/** Switches to `model`, keeping the current effort when it supports it. */
export const selectModel = (
	model: AiModel,
	effort?: AiReasoningEffort | null,
): AiModelSelection => ({
	modelId: model.id,
	reasoningEffort: effortFor(model, effort),
});

/** Restores an offered model and effort, or follows the agent default when unavailable. */
export const getAvailableModelSelection = (
	catalog: AiModelCatalog,
	selection?: AiModelSelection | null,
): AiModelSelection | null => {
	const model = findModel(catalog, selection?.modelId);
	return model ? selectModel(model, selection?.reasoningEffort) : null;
};
