import { expect, test } from "vitest";
import { agentRoutines } from "../agent/agent-routines.js";
import defineAgent from "../agent/define-agent.js";
import defineRoutine from "../agent/define-routine.js";
import lucidAgent from "../agent/lucid-agent.js";
import { getAgents } from "../agent/registry.js";
import type { AgentDefinition } from "../agent/types.js";
import { copy } from "../i18n/copy.js";
import type { ResolvedAdminCopy } from "../i18n/types.js";
import { agentTools } from "../tools/lucid-tools.js";
import checkAgentDefinitions from "./checks/check-agent-definitions.js";
import ConfigSchema from "./config-schema.js";

const routine = defineRoutine({
	key: "weekly-audit",
	label: "Weekly audit",
	instructions: "Audit the site.",
	schedule: { cron: "0  9 * * 1" },
});
const agent = defineAgent({
	key: "seo",
	label: "SEO Agent",
	description: "Reviews metadata.",
	tools: [agentTools.read()],
	routines: [routine],
});
const check = (agents: AgentDefinition[]) => () =>
	checkAgentDefinitions(
		ConfigSchema.pick({ ai: true }).parse({
			ai: { agents },
		}),
	);

test("MCP stays off until it is configured, and agents default to Lucid's", () => {
	const config = ConfigSchema.pick({ ai: true, mcp: true });
	expect(config.parse({})).toMatchObject({
		ai: { agents: [lucidAgent] },
		mcp: { enabled: false, tools: [], skills: [] },
	});
	expect(config.parse({ ai: { agents: [] } }).ai.agents).toEqual([]);
	expect(config.parse({ ai: { agents: false } }).ai.agents).toEqual([]);
	expect(config.parse({ mcp: {} }).mcp.enabled).toBe(true);
	expect(config.parse({ mcp: false }).mcp.enabled).toBe(false);
	expect(config.parse({ ai: false, mcp: true })).toMatchObject({
		ai: { enabled: false },
		mcp: { enabled: true },
	});
});

test("media generation takes a boolean for every type, or settings per type", () => {
	const schema = ConfigSchema.pick({ ai: true });
	const media = (mediaGeneration: unknown) =>
		schema.parse({ ai: { mediaGeneration } }).ai.mediaGeneration;

	expect(media(false)).toEqual({
		image: { enabled: false, models: {} },
		audio: { enabled: false, models: {} },
	});
	expect(
		media({ image: { models: { available: ["a", "b"] } }, audio: false }),
	).toEqual({
		image: { enabled: true, models: { available: ["a", "b"] } },
		audio: { enabled: false, models: {} },
	});
	expect(() =>
		media({ image: { models: { default: "c", available: ["a"] } } }),
	).toThrow("The default model must be one of the available models.");
});

test("only enabled agents are used, and only while their feature is on", () => {
	const off = defineAgent({
		key: "off",
		label: "Off",
		description: "Switched off.",
		enabled: false,
	});
	const resolve = (agentsEnabled = true, enabled = true) =>
		getAgents(
			ConfigSchema.pick({ ai: true }).parse({
				ai: {
					enabled,
					agents: agentsEnabled ? [agent, off] : false,
				},
			}),
		).map((item) => item.key);
	expect(resolve()).toEqual(["seo"]);
	expect(resolve(false)).toEqual([]);
	expect(resolve(true, false)).toEqual([]);
});

test("routines normalize their schedule and default to UTC", () => {
	expect(routine.conversationMode).toBe("new");
	expect(routine.schedule).toEqual({ cron: "0 9 * * 1", timezone: "UTC" });
});

test("routines can opt into reusing their chat", () => {
	const reusable = defineRoutine({
		key: "reuse",
		label: "Reuse",
		instructions: "Check things.",
		conversationMode: "reuse",
		schedule: { cron: "0 9 * * 1" },
	});
	expect(reusable.conversationMode).toBe("reuse");
	expect(
		check([
			defineAgent({
				key: "test",
				label: "Test",
				description: "Test",
				routines: [reusable],
			}),
		]),
	).not.toThrow();
});

test("suggestions normalize admin copy and reject empty messages", () => {
	const suggested = defineAgent({
		key: "suggested",
		label: "Suggested",
		description: "Helps editors.",
		suggestions: [
			{
				label: copy("admin:agent.suggestion.label"),
				description: "Find content to improve",
				message: "\n    Review the latest pages.\n    Suggest improvements.\n",
			},
		],
	});

	expect(check([suggested])).not.toThrow();
	expect(suggested.suggestions[0]).toMatchObject({
		label: { type: "lucid.copy", scope: "admin" },
		description: { type: "lucid.literal", value: "Find content to improve" },
		message: {
			type: "lucid.literal",
			value: "Review the latest pages.\nSuggest improvements.",
		},
	});
	expect(
		check([
			{
				...suggested,
				suggestions: [
					{
						...suggested.suggestions[0],
						message: copy.literal(" "),
					},
				],
			},
		]),
	).toThrow('Agent "suggested" suggestion 1 needs a message.');
});

test("agent and routine keys are unique and schedules must be valid", () => {
	expect(check([agent])).not.toThrow();
	expect(check([agent, agent])).toThrow(
		'Agent "seo" is registered more than once.',
	);
	expect(check([{ ...agent, key: "SEO" }])).toThrow('Invalid agent key "SEO".');
	expect(check([{ ...agent, key: "2seo" }])).toThrow(
		'Invalid agent key "2seo". Use lowercase letters, numbers and single hyphens, starting with a letter',
	);
	expect(
		check([{ ...agent, routines: [{ ...routine, key: "weekly_audit" }] }]),
	).toThrow('Invalid routine key "seo:weekly_audit".');
	expect(check([{ ...agent, routines: [routine, routine] }])).toThrow(
		'Routine "seo:weekly-audit" is registered more than once.',
	);
	expect(
		check([
			{
				...agent,
				routines: [{ ...routine, schedule: { cron: "* *", timezone: "UTC" } }],
			},
		]),
	).toThrow('Routine "seo:weekly-audit" has an invalid schedule.');
});

test("routine labels can be translated, and the text written in config is checked", () => {
	const labeled = (label: ResolvedAdminCopy) =>
		check([{ ...agent, routines: [{ ...routine, label }] }]);
	expect(labeled(copy("admin:routines.audit.label"))).not.toThrow();
	expect(labeled(copy.literal(" "))).toThrow(
		'Routine "seo:weekly-audit" needs a label',
	);
});

test("routines can run on events alone, but need a schedule or an event", () => {
	const onEvents = defineRoutine({
		key: "alt-text",
		label: "Alt text",
		instructions: "Write alt text.",
		events: [{ event: "media:created", filter: { mediaTypes: ["image"] } }],
	});
	expect(onEvents.schedule).toBeNull();
	expect(check([{ ...agent, routines: [onEvents] }])).not.toThrow();
	expect(
		check([{ ...agent, routines: [{ ...onEvents, events: [] }] }]),
	).toThrow('Routine "seo:alt-text" needs a schedule or at least one event.');
});

test("routine tool settings accept the agent's tools and reject unknown keys", () => {
	expect(
		check([
			{
				...agent,
				routines: [
					{
						...routine,
						toolSettings: {
							lucid_collections_list: { requiresConfirmation: true },
						},
					},
				],
			},
		]),
	).not.toThrow();
	expect(
		check([
			{
				...agent,
				routines: [
					{
						...routine,
						toolSettings: { unknown_tool: { requiresConfirmation: false } },
					},
				],
			},
		]),
	).toThrow("must name tools");
});

test("the ready-made content translation routine can save directly without asking", () => {
	const contentTranslation = agentRoutines.contentTranslation({
		toolSettings: {
			lucid_documents_translate: { requiresConfirmation: false },
		},
	});
	expect(contentTranslation.toolSettings).toEqual({
		lucid_documents_translate: { requiresConfirmation: false },
	});
	expect(
		check([
			defineAgent({
				key: "translator",
				label: "Translator",
				description: "Keeps translations up to date.",
				tools: [agentTools.documents.translate({ direct: true })],
				routines: [contentTranslation],
			}),
		]),
	).not.toThrow();
});

test("builder editing needs builder reading", () => {
	const builder = (features: { read?: boolean; edit?: boolean }) =>
		check([
			defineAgent({
				key: "builder",
				label: "Builder",
				description: "Edits pages.",
				features: { builder: features },
			}),
		]);

	expect(builder({ read: false })).not.toThrow();
	expect(builder({ read: false, edit: true })).toThrow(
		"features.builder.edit without features.builder.read",
	);
});

test("sub-agent lists only name registered agents, including ones registered later", () => {
	const writer = defineAgent({
		key: "writer",
		label: "Writer",
		description: "Writes copy.",
	});
	const lead = (subagents: readonly string[]) =>
		defineAgent({
			key: "lead",
			label: "Lead",
			description: "Delegates.",
			features: { subagents },
		});

	expect(check([lead(["writer"]), writer])).not.toThrow();
	expect(check([lead(["editor"]), writer])).toThrow(
		'Agent "lead" lists sub-agent "editor" in features.subagents, which is not a registered agent.',
	);
});
