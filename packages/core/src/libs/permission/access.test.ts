import { describe, expect, test } from "vitest";
import LucidError from "../../utils/errors/lucid-error.js";
import defineAgent from "../agent/define-agent.js";
import defineCollection from "../collection/define-collection.js";
import { type AccessGroup, accessGroupSchema } from "./access-config.js";
import {
	type AccessConfig,
	getCapabilityRegistry,
	getExternalCapability,
} from "./capabilities.js";
import {
	getGrantablePermissionRegistry,
	getValidPermissions,
	isCorePermission,
} from "./registry.js";
import {
	filterExternalScopes,
	getExternalScopeGroups,
	isCoreExternalScope,
} from "./scopes.js";

const group: AccessGroup = {
	key: "reports",
	label: "Reports",
	permissions: {
		"reports:read": {
			label: "Read reports",
			description: "View reporting data.",
		},
	},
	scopes: {
		"reports:read": { userPermission: "reports:read" },
		"reports:user": {
			userPermission: null,
			label: "Read your reports",
			principalTypes: ["user"],
		},
		"reports:system": {
			userPermission: null,
			label: "Rebuild reports",
			principalTypes: ["system"],
		},
	},
};
const config = (groups: AccessGroup[] = [group]): AccessConfig => ({
	collections: [],
	access: groups.map((value) => accessGroupSchema.parse(value)),
	ai: {
		enabled: true,
		chatTitles: true,
		altGeneration: true,
		contentTranslation: true,
		mediaGeneration: {
			image: { enabled: true, models: {} },
			audio: { enabled: true, models: {} },
		},
		customGeneration: true,
		agents: [],
	},
	mcp: { enabled: false, tools: [], skills: [] },
	deploys: [],
});

test("role grants put content and agents before administration and destructive actions last", () => {
	const resolved = config();
	resolved.collections = [
		defineCollection({
			key: "pages",
			mode: "multiple",
			details: { labels: { singular: "Page", plural: "Pages" } },
		}),
	];
	resolved.ai.agents = [
		defineAgent({ key: "seo", label: "SEO", description: "SEO", tools: [] }),
	];
	const groups = getGrantablePermissionRegistry(resolved);
	expect(groups.map((value) => value.key)).toEqual([
		"documents:pages",
		"media",
		"requests",
		"agents:seo",
		"ai",
		"users",
		"roles",
		"integrations",
		"emails",
		"jobs",
		"settings",
		"reports",
	]);
	//* collection permissions sit in one subgroup per action, each pairing it with its request permission
	expect(groups[0]?.permissions).toEqual([]);
	expect(
		groups[0]?.subgroups?.map((subgroup) => [
			subgroup.key,
			subgroup.permissions.map((value) => value.key),
		]),
	).toEqual([
		["read", ["documents:pages:read"]],
		["create", ["documents:pages:create", "documents:pages:create-request"]],
		[
			"update",
			[
				"documents:pages:update",
				"documents:pages:update-request",
				"documents:pages:restore-revisions",
			],
		],
		["publish", ["documents:pages:publish", "documents:pages:publish-request"]],
		["review", ["documents:pages:review"]],
		["delete", ["documents:pages:delete", "documents:pages:delete-request"]],
	]);
	expect(
		groups
			.find((value) => value.key === "agents:seo")
			?.permissions.map((value) => value.key),
	).toEqual([
		"agents:seo:chat",
		"agents:seo:manage-own-routines",
		"agents:seo:manage-code-routines",
	]);
	expect(isCorePermission("agents:seo:manage-own-routines")).toBe(true);
	expect(getValidPermissions(resolved)).toContain(
		"agents:seo:manage-own-routines",
	);
});

test("roles are only offered AI permissions for the AI features switched on, which stay valid", () => {
	const resolved = config();
	resolved.ai.mediaGeneration.audio.enabled = false;
	resolved.ai.agents = [];
	expect(
		getGrantablePermissionRegistry(resolved)
			.find((value) => value.key === "ai")
			?.permissions.map((value) => value.key),
	).toEqual(["ai:generate-images", "ai:generate-alt-text", "ai:translate"]);

	const off = config();
	off.ai.enabled = false;
	expect(
		getGrantablePermissionRegistry(off).some((value) => value.key === "ai"),
	).toBe(false);
	expect(getValidPermissions(off)).toContain("ai:translate");
});

test("switched-off agents keep their permissions valid, but roles aren't offered them", () => {
	const resolved = config();
	resolved.ai.agents = [
		defineAgent({
			key: "seo",
			label: "SEO",
			description: "SEO",
			tools: [],
			enabled: false,
		}),
	];

	expect(
		getGrantablePermissionRegistry(resolved).some(
			(value) => value.key === "agents:seo",
		),
	).toBe(false);
	expect(getValidPermissions(resolved)).toContain("agents:seo:chat");
});

describe("custom access", () => {
	test("uses shared labels without exposing permissions as scopes automatically", () => {
		const resolved = config([
			{
				...group,
				permissions: {
					...group.permissions,
					"reports:manage": { label: "Manage reports" },
				},
			},
		]);
		expect(getValidPermissions(resolved)).toContain("reports:manage");
		expect(getExternalCapability(resolved, "reports:manage")).toBeUndefined();
		const scopes = getExternalScopeGroups(resolved).find(
			(value) => value.key === "reports",
		);
		expect(
			scopes?.scopes.find((value) => value.key === "reports:read")?.details,
		).toEqual({
			label: { type: "lucid.literal", value: "Read reports" },
			description: { type: "lucid.literal", value: "View reporting data." },
		});
		expect(isCoreExternalScope(resolved, "reports:read")).toBe(false);
		expect(isCoreExternalScope(resolved, "media:read")).toBe(true);
	});

	test.each(["system", "user"] as const)(
		"filters unknown, removed and incompatible scopes for %s credentials",
		(principalType) => {
			const granted = [
				"reports:read",
				"reports:user",
				"reports:system",
				"reports:unknown",
			];
			expect(filterExternalScopes(config(), granted, principalType)).toEqual([
				"reports:read",
				`reports:${principalType}`,
			]);
			expect(filterExternalScopes(config([]), granted, principalType)).toEqual(
				[],
			);
		},
	);

	test("resolves forward permission references and scope label overrides", () => {
		const resolved = config([
			{
				key: "exports",
				label: "Exports",
				scopes: {
					"exports:read": {
						userPermission: "reports:read",
						label: "Read exports",
					},
				},
			},
			group,
		]);
		expect(
			getExternalCapability(resolved, "exports:read")?.userPermission,
		).toBe("reports:read");
		expect(
			getExternalScopeGroups(resolved).find((value) => value.key === "exports")
				?.scopes[0]?.details.label,
		).toEqual({ type: "lucid.literal", value: "Read exports" });
	});

	test.each([
		[{ ...group, key: "account" }],
		[group, group],
		[group, { ...group, key: "duplicate" }],
		[
			{
				key: "bad",
				label: "Bad",
				permissions: { "media:read": { label: "Read" } },
			},
		],
		[
			{
				key: "bad",
				label: "Bad",
				scopes: { "reports:read": { userPermission: "missing:read" } },
			},
		],
		[
			{
				key: "bad",
				label: "Bad",
				scopes: { "reports:read": { userPermission: null } },
			},
		],
	] satisfies AccessGroup[][])(
		"rejects conflicting or incomplete definitions",
		(...groups) => {
			expect(() => getCapabilityRegistry(config(groups))).toThrow(LucidError);
		},
	);

	test("includes scope and permission keys in translated configuration errors", () => {
		expect(() =>
			getCapabilityRegistry(
				config([
					{
						key: "reports",
						label: "Reports",
						scopes: { "reports:read": { userPermission: "missing:read" } },
					},
				]),
			),
		).toThrow(
			'Scope "reports:read" refers to an unknown user permission: "missing:read".',
		);
	});

	test("takes permission and scope keys as kebab-case segments joined by colons", () => {
		const parses = (key: string) =>
			accessGroupSchema.safeParse({
				key: "reports",
				label: "Reports",
				permissions: { [key]: { label: "Read" } },
				scopes: { [key]: { userPermission: null, label: "Read" } },
			}).success;
		expect(parses("reports:read-all")).toBe(true);
		for (const key of ["reports", "reports:read_all", "Reports:read"]) {
			expect(parses(key), key).toBe(false);
		}
	});

	test("takes kebab-case group keys", () => {
		const parses = (key: string) =>
			accessGroupSchema.safeParse({ key, label: "Reports" }).success;
		expect(parses("sales-reports")).toBe(true);
		for (const key of ["sales_reports", "sales:reports", "Reports"]) {
			expect(parses(key), key).toBe(false);
		}
	});

	test("requires an explicit user permission policy and non-empty principal types", () => {
		for (const scope of [
			{ label: "Read" },
			{ label: "Read", userPermission: null, principalTypes: [] },
		]) {
			expect(
				accessGroupSchema.safeParse({
					key: "reports",
					label: "Reports",
					scopes: { "reports:read": scope },
				}).success,
			).toBe(false);
		}
	});
});
