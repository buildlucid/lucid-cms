import { describe, expect, test } from "vitest";
import { agentModelCatalog as catalog } from "../../utils/test-helpers/agent-models.js";
import { resolveModelSelection } from "./model-selection.js";

describe("model selection", () => {
	test("prefers the chat, then the routine, agent and hosted defaults", () => {
		const agent = {
			default: { modelId: "test-model", reasoningEffort: "high" as const },
		};
		const routine = { modelId: "small-model" };
		expect(resolveModelSelection({ catalog })?.selection).toEqual(
			catalog.default,
		);
		expect(
			resolveModelSelection({ catalog, agent })?.selection.reasoningEffort,
		).toBe("high");
		expect(
			resolveModelSelection({ catalog, agent, routine })?.selection,
		).toEqual({ modelId: "small-model", reasoningEffort: null });
		expect(
			resolveModelSelection({
				catalog,
				agent,
				routine,
				selection: catalog.default,
			})?.selection,
		).toEqual(catalog.default);
	});
	test("keeps to the agent's models, falling back to the hosted ones when none are offered", () => {
		const result = resolveModelSelection({
			catalog,
			agent: { available: ["small-model"] },
			selection: { modelId: "test-model" },
		});
		expect(result?.models.map((model) => model.id)).toEqual(["small-model"]);
		expect(result?.selection).toEqual({
			modelId: "small-model",
			reasoningEffort: null,
		});
		expect(
			resolveModelSelection({ catalog, agent: { available: ["retired"] } })
				?.models,
		).toEqual(catalog.models);
	});
	test("reads a retired model's ID as the model that replaced it", () => {
		const replaced = {
			...catalog,
			models: catalog.models.map((model) =>
				model.id === "small-model"
					? { ...model, replaces: ["old-model"] }
					: model,
			),
		};
		const result = resolveModelSelection({
			catalog: replaced,
			agent: { available: ["old-model"] },
			selection: { modelId: "old-model" },
		});
		expect(result?.models.map((model) => model.id)).toEqual(["small-model"]);
		expect(result?.selection.modelId).toBe("small-model");
	});
	test("falls back to the model's default effort without changing its model", () => {
		expect(
			resolveModelSelection({
				catalog,
				selection: { modelId: "test-model", reasoningEffort: "xhigh" },
			})?.selection,
		).toEqual(catalog.default);
	});
});
