import { describe, expect, type Lucid, requires, test } from "#harness/vitest";

type Parameter = { name: string; in: string; schema?: unknown };

type OpenApiDocument = {
	paths: Record<string, Record<string, { parameters?: Parameter[] }>>;
	components?: { schemas?: Record<string, unknown> };
};

const fetchDocument = async (lucid: Lucid) => {
	const served = await lucid
		.session()
		.request<OpenApiDocument>({ path: "/api/openapi" });
	expect(served.status).toBe(200);
	return served.body;
};

/** Every operation in the document, keyed like `GET /api/v1/roles/{id}`. */
const operations = (document: OpenApiDocument) =>
	Object.entries(document.paths).flatMap(([path, item]) =>
		Object.entries(item).map(
			([method, operation]) =>
				[`${method.toUpperCase()} ${path}`, path, operation] as const,
		),
	);

/** Every `$ref` value anywhere in the document. */
const references = (value: unknown): string[] => {
	if (Array.isArray(value)) return value.flatMap(references);
	if (typeof value !== "object" || value === null) return [];
	return Object.entries(value).flatMap(([key, child]) =>
		key === "$ref" && typeof child === "string" ? [child] : references(child),
	);
};

describe("OpenAPI document", () => {
	requires("feature:openApi");

	test("references only named components that exist", async ({ lucid }) => {
		const document = await fetchDocument(lucid);
		const names = Object.keys(document.components?.schemas ?? {});

		expect(
			[...new Set(references(document))].filter(
				(ref) => !names.some((name) => ref === `#/components/schemas/${name}`),
			),
		).toEqual([]);
		//* Zod names unnamed recursive schemas `__schema0` in every conversion, so they're renamed
		expect(names.filter((name) => name.startsWith("__"))).toEqual([]);
	});

	test("gives every parameter a schema", async ({ lucid }) => {
		const document = await fetchDocument(lucid);

		expect(
			operations(document).flatMap(([key, , operation]) =>
				(operation.parameters ?? [])
					.filter((parameter) => parameter.schema === undefined)
					.map((parameter) => `${key} ${parameter.in}:${parameter.name}`),
			),
		).toEqual([]);
	});

	test("lists exactly the path parameters each path has", async ({ lucid }) => {
		const document = await fetchDocument(lucid);

		expect(
			operations(document).flatMap(([key, path, operation]) => {
				const expected = Array.from(
					path.matchAll(/\{([^}]+)\}/g),
					([, name]) => name,
				).sort();
				const listed = (operation.parameters ?? [])
					.filter((parameter) => parameter.in === "path")
					.map((parameter) => parameter.name)
					.sort();
				return expected.join() === listed.join() ? [] : [key];
			}),
		).toEqual([]);
	});
});
