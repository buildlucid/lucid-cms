import { describe, expect, test } from "vitest";
import { ExternalScopes } from "./external-scopes.js";
import { getInvalidExternalScopes, getValidExternalScopes } from "./scopes.js";

const featureConfig = (mcp: boolean) => ({
	ai: {
		enabled: true,
		chatTitles: true,
		altGeneration: true,
		mediaGeneration: {
			image: { enabled: true, models: {} },
			audio: { enabled: true, models: {} },
		},
		customGeneration: true,
		agents: [],
	},
	mcp: { enabled: mcp, tools: [], skills: [] },
});

describe("external scopes", () => {
	test("makes account access available only to user principals", () => {
		expect(
			getValidExternalScopes(
				{
					collections: [],
					access: [],
					...featureConfig(false),
					deploys: [],
				},
				{ principalType: "user" },
			),
		).toContain(ExternalScopes.AccountRead);
		expect(
			getValidExternalScopes(
				{
					collections: [],
					access: [],
					...featureConfig(false),
					deploys: [],
				},
				{ principalType: "system" },
			),
		).not.toContain(ExternalScopes.AccountRead);
		expect(
			getValidExternalScopes({
				collections: [],
				access: [],
				...featureConfig(false),
				deploys: [],
			}),
		).toContain(ExternalScopes.AccountRead);
	});

	test("rejects account access for system integrations", () => {
		expect(
			getInvalidExternalScopes(
				{
					collections: [],
					access: [],
					...featureConfig(false),
					deploys: [],
				},
				[ExternalScopes.AccountRead],
				{
					principalType: "system",
				},
			),
		).toEqual([ExternalScopes.AccountRead]);
		expect(
			getInvalidExternalScopes(
				{
					collections: [],
					access: [],
					...featureConfig(false),
					deploys: [],
				},
				[ExternalScopes.AccountRead],
				{
					principalType: "user",
				},
			),
		).toEqual([]);
	});

	test("offers MCP access only when MCP is enabled", () => {
		expect(
			getValidExternalScopes({
				collections: [],
				access: [],
				...featureConfig(true),
				deploys: [],
			}),
		).toContain(ExternalScopes.McpAccess);
		expect(
			getValidExternalScopes({
				collections: [],
				access: [],
				...featureConfig(false),
				deploys: [],
			}),
		).not.toContain(ExternalScopes.McpAccess);
	});
});
