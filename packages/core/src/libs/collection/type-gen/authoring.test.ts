import { spawnSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { expect, test } from "vitest";
import defineBrick from "../define-brick.js";
import defineCollection from "../define-collection.js";
import field from "../definitions/fields/field.js";
import generateCollectionTypes from "./index.js";

test("generated toolkit inputs and patch paths type-check real calls", async () => {
	const collection = defineCollection({
		key: "typed-article",
		mode: "multiple",
		localized: true,
		details: { labels: { singular: "Article", plural: "Articles" } },
		bricks: {
			builder: [
				defineBrick({
					key: "hero",
					fields: [field.text("heading", { localized: true })],
				}),
			],
		},
		fields: [
			field.text("title", { localized: true }),
			field.json("settings"),
			field.repeater("links", {
				fields: [field.text("label", { localized: false })],
			}),
			field.relation("related", {
				collection: "typed-article",
				localized: false,
				multiple: true,
			}),
		],
	});
	const generated = generateCollectionTypes({
		collections: [collection],
		localization: {
			defaultLocale: "en",
			locales: [{ code: "en" }, { code: "fr" }],
		},
	});
	const directory = await mkdtemp(join(tmpdir(), "lucid-authoring-types-"));
	try {
		const files = [generated.client, generated.writes];
		const augmentations = files.flatMap(
			(file) => file.moduleAugmentations ?? [],
		);
		expect(augmentations.map((item) => item.module)).toEqual([
			"@lucidcms/core/types",
			"@lucidcms/core/types",
		]);
		await writeFile(
			join(directory, "generated.mts"),
			[
				...new Set(files.flatMap((file) => file.imports ?? [])),
				...files.flatMap((file) => file.declarations ?? []),
				...augmentations.map(
					(item) =>
						`declare module "${item.module}" { ${item.declarations.join("\n")} }`,
				),
			].join("\n"),
		);
		const script = join(directory, "usage.mts");
		await writeFile(
			script,
			`
import "./generated.mjs";
import type { Toolkit, DocumentEditToken } from "@lucidcms/core/types";
declare const toolkit: Toolkit;
declare const token: DocumentEditToken;
const actor = { type: "system" } as const;
toolkit.documents.createSingle({ collectionKey: "typed-article", actor, data: { fields: { title: { en: "Hello" }, links: [{ fields: { label: "Label" } }] } } });
toolkit.documents.updateSingle({ collectionKey: "typed-article", id: 1, actor, ifUnchanged: token, data: { fields: { title: { fr: "Bonjour" } } } });
toolkit.documents.patchSingle({ collectionKey: "typed-article", id: 1, actor, operations: [{ op: "set", path: ["fields", "links", { ref: "item" }, "fields", "label"], value: "Updated" }] });
toolkit.documents.patchSingle({ collectionKey: "typed-article", id: 1, actor, operations: [{ op: "set", path: ["bricks", "builder", { key: "hero", ref: "item" }, "fields", "heading", "en"], value: "Heading" }] });
// @ts-expect-error Unknown fields are rejected for generated collections.
toolkit.documents.updateSingle({ collectionKey: "typed-article", id: 1, actor, data: { fields: { typo: true } } });
// @ts-expect-error Locale maps only accept enabled locales.
toolkit.documents.updateSingle({ collectionKey: "typed-article", id: 1, actor, data: { fields: { title: { de: "Wrong locale" } } } });
// @ts-expect-error Values retain their field type.
toolkit.documents.updateSingle({ collectionKey: "typed-article", id: 1, actor, data: { fields: { title: { en: 123 } } } });
// @ts-expect-error Edit tokens cannot be confused with arbitrary strings.
toolkit.documents.updateSingle({ collectionKey: "typed-article", id: 1, actor, ifUnchanged: "latest", data: {} });
// @ts-expect-error JSON is a whole value, not a traversable field group.
toolkit.documents.patchSingle({ collectionKey: "typed-article", id: 1, actor, operations: [{ op: "set", path: ["fields", "settings", "nested"], value: true }] });
// @ts-expect-error The selected text field needs a string or null.
toolkit.documents.patchSingle({ collectionKey: "typed-article", id: 1, actor, operations: [{ op: "set", path: ["fields", "title", "en"], value: 123 }] });
// @ts-expect-error Connections use the collection-aware relation value.
toolkit.documents.patchSingle({ collectionKey: "typed-article", id: 1, actor, operations: [{ op: "connect", path: ["fields", "related"], values: [{ collectionKey: "other", id: 1 }] }] });
const result = await toolkit.documents.getEditable({ collectionKey: "typed-article", id: 1 });
if (result.data) {
    const title: string | null = result.data.data.fields.title.en;
    const ref: string | undefined = result.data.data.fields.links[0]?.ref;
}
`,
		);
		const root = resolve(import.meta.dirname, "../../../../../..");
		const tsconfig = join(directory, "tsconfig.json");
		await writeFile(
			tsconfig,
			JSON.stringify({
				compilerOptions: {
					target: "ESNext",
					module: "NodeNext",
					moduleResolution: "NodeNext",
					strict: true,
					skipLibCheck: true,
					noEmit: true,
					esModuleInterop: true,
					resolveJsonModule: true,
					paths: {
						"@lucidcms/core/types": [
							join(root, "packages/core/src/exports/types.ts"),
						],
						"@lucidcms/sqlite": [join(root, "packages/db-sqlite/src/index.ts")],
						"@lucidcms/node": [
							join(root, "packages/runtime-node/src/index.ts"),
						],
					},
				},
				files: [script],
			}),
		);
		const tsc = join(
			dirname(
				createRequire(import.meta.url).resolve("typescript/package.json"),
			),
			"bin/tsc",
		);
		const result = spawnSync(
			process.execPath,
			[tsc, "-p", tsconfig, "--pretty", "false"],
			{ encoding: "utf8" },
		);
		expect(result.stdout.split("\n").filter(Boolean)).toEqual([]);
		expect(result.status).toBe(0);
	} finally {
		await rm(directory, { recursive: true, force: true });
	}
}, 60_000);
