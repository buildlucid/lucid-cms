import { expect, test } from "vitest";
import z from "zod";
import isPlainObject from "../../utils/helpers/is-plain-object.js";
import defineAgent from "../agent/define-agent.js";
import runnerTools from "../agent/runner-tools.js";
import { agentTools, mcpTools } from "./lucid-tools.js";

const options = {
	key: "research",
	label: "Research",
	description: "Researches topics.",
};

test("built-in features are enabled by default and explicit bundles flatten", () => {
	const agent = defineAgent({ ...options, tools: [agentTools.read()] });
	expect(agent.tools.map((tool) => tool.key)).toEqual([
		"lucid_media_analyze",
		"lucid_media_read_file",
		"lucid_media_generate_image",
		"lucid_media_edit_image",
		"lucid_media_generate_audio",
		"lucid_web_search",
		"lucid_web_read",
		"lucid_media_add_to_library",
		"lucid_builder_read",
		"lucid_builder_focus",
		"lucid_builder_update",
		"lucid_memories_save",
		"lucid_memories_delete",
		"lucid_subagents_list",
		"lucid_subagents_start",
		"lucid_subagents_message",
		"lucid_subagents_wait",
		"lucid_subagents_read",
		"lucid_subagents_stop",
		...agentTools.read().map((tool) => tool.key),
	]);
	expect(mcpTools.all().map((tool) => tool.key)).toContain(
		"lucid_media_preview",
	);
});

test("bundles never share a tool, so any of them can be combined", () => {
	const keys = [
		agentTools.read(),
		agentTools.edit(),
		agentTools.review(),
		agentTools.system(),
	].flatMap((bundle) => bundle.map((tool) => tool.key));
	expect(new Set(keys).size).toBe(keys.length);
});

test("namespaced tools create the tool they are named after", () => {
	expect(agentTools.documents.find().key).toBe("lucid_documents_find");
	expect(agentTools.jobs.runSchedule().key).toBe("lucid_jobs_run_schedule");
	expect(agentTools.aiUsage.get().key).toBe("lucid_ai_usage_get");
	expect(mcpTools.media.preview().key).toBe("lucid_media_preview");
});

test("all features can be disabled without registering supporting tools", () => {
	const agent = defineAgent({
		...options,
		features: {
			media: {
				upload: false,
				addToLibrary: false,
				attach: false,
				analyze: false,
				readFile: false,
				generate: false,
			},
			documents: { attach: false },
			builder: { read: false },
			memory: { read: false },
			web: { search: false, read: false },
			subagents: false,
		},
	});
	expect(agent.tools).toEqual([]);
});

test("sub-agents can start any agent unless limited to a list of keys", () => {
	expect(defineAgent(options).features.subagents).toEqual({ enabled: true });
	expect(
		defineAgent({ ...options, features: { subagents: ["writer"] } }).features
			.subagents,
	).toEqual({ enabled: true, agents: ["writer"] });
});

test("builder editing follows builder reading by default, and the builder tools only appear on a document screen", () => {
	const keys = (builder: { read?: boolean; edit?: boolean }) =>
		defineAgent({ ...options, features: { builder } })
			.tools.filter((tool) => tool.key.startsWith("lucid_builder_"))
			.map((tool) => tool.key);
	expect(keys({ edit: false })).toEqual([
		"lucid_builder_read",
		"lucid_builder_focus",
	]);
	expect(keys({ read: false })).toEqual([]);

	const [read] = defineAgent(options).tools.filter(
		(tool) => tool.key === "lucid_builder_read",
	);
	const config = {} as never;
	expect(read?.available?.({ config, aiAccess: [], screen: "document" })).toBe(
		true,
	);
	expect(read?.available?.({ config, aiAccess: [], screen: "media" })).toBe(
		false,
	);
	expect(read?.available?.({ config, aiAccess: [] })).toBe(false);
});

test("library promotion is its own feature, so generated media can be promoted without composer uploads", () => {
	const promotion = (media: { upload?: boolean; addToLibrary?: boolean }) =>
		defineAgent({ ...options, features: { media } }).tools.find(
			(tool) => tool.key === "lucid_media_add_to_library",
		);
	expect(promotion({ upload: false })?.requiresConfirmation).toBe(true);
	expect(promotion({ addToLibrary: false })).toBeUndefined();
});

test("web features reject invalid domains when the config loads", () => {
	expect(() =>
		defineAgent({
			...options,
			features: { web: { allowedDomains: ["https://example.com"] } },
		}),
	).toThrow("public hostnames");
	expect(() =>
		defineAgent({
			...options,
			features: { web: { allowedDomains: [" Example.com "] } },
		}),
	).not.toThrow();
});

test("the system bundle holds the reads, and the system writes ask first", () => {
	expect(agentTools.system().map((tool) => tool.key)).toEqual([
		"lucid_emails_find",
		"lucid_emails_get",
		"lucid_jobs_find",
		"lucid_jobs_get",
		"lucid_jobs_list_schedules",
		"lucid_deploys_get",
		"lucid_settings_get",
		"lucid_ai_usage_get",
	]);
	expect(agentTools.system().every((tool) => tool.readOnly)).toBe(true);
	expect(agentTools.emails.resend().requiresConfirmation).toBe(true);
	expect(agentTools.jobs.runSchedule().requiresConfirmation).toBe(true);
	expect(agentTools.deploys.run().requiresConfirmation).toBe(true);
	expect(agentTools.deploys.update().requiresConfirmation).toBe(true);
});

const allowsNull = (schema: unknown): boolean =>
	isPlainObject(schema) &&
	(schema.type === "null" ||
		(Array.isArray(schema.type) && schema.type.includes("null")) ||
		(Array.isArray(schema.anyOf) && schema.anyOf.some(allowsNull)));

/** Paths of optional properties that also take null. */
const optionalNullable = (schema: unknown, path = ""): string[] => {
	if (Array.isArray(schema)) {
		return schema.flatMap((item) => optionalNullable(item, path));
	}
	if (!isPlainObject(schema)) return [];

	const required = new Set(
		Array.isArray(schema.required) ? schema.required : [],
	);
	const properties = isPlainObject(schema.properties) ? schema.properties : {};
	return [
		...Object.entries(properties).flatMap(([key, value]) => [
			...(!required.has(key) && allowsNull(value) ? [`${path}${key}`] : []),
			...optionalNullable(value, `${path}${key}.`),
		]),
		...["items", "anyOf", "oneOf", "allOf", "additionalProperties"].flatMap(
			(key) => optionalNullable(schema[key], path),
		),
	];
};

//* models fill every optional key that takes null with null, so null can't also mean "clear it"
test("agent tool inputs never take null in an optional field", () => {
	const tools = [
		...defineAgent(options).tools,
		...Object.values(agentTools).flatMap((group) =>
			typeof group === "function"
				? []
				: Object.values(group).map((create) => create()),
		),
		...Object.values(runnerTools),
	];
	const found = tools.flatMap((tool) =>
		optionalNullable(z.toJSONSchema(tool.input, { io: "input" })).map(
			(path) => `${tool.key}: ${path}`,
		),
	);
	expect(found).toEqual([]);
});
