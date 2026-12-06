import type { Kysely } from "kysely";
import type { LucidDb } from "../../exports/types.js";

// Public augmentation must also work when LucidDb inherits dynamic table keys.
declare module "../../exports/types.js" {
	interface LucidDb {
		plugin_type_contract_notes: { id: number; message: string };
	}
}

type Equal<A, B> =
	(<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
		? true
		: false;
type Assert<T extends true> = T;

type DocumentRow = LucidDb["lucid_document__articles"];
type VersionRow = LucidDb["lucid_document__articles__ver"];
type BrickRow = LucidDb["lucid_document__articles__hero"];
type FieldsRow = LucidDb["lucid_document__articles__fld"];
type RepeaterRow = LucidDb["lucid_document__articles__hero__links"];

type DocumentOrder = Assert<Equal<DocumentRow["order"], string | null>>;
type VersionContent = Assert<Equal<VersionRow["content_id"], string>>;
type VersionSource = Assert<Equal<VersionRow["promoted_from"], number | null>>;
type BrickPosition = Assert<Equal<BrickRow["position"], number>>;
type FieldsLocale = Assert<Equal<FieldsRow["locale"], string | null>>;
type RepeaterParent = Assert<
	Equal<RepeaterRow["parent_id"], number | null | undefined>
>;
type AugmentedRow = Assert<
	Equal<LucidDb["plugin_type_contract_notes"], { id: number; message: string }>
>;

const selectRows = (db: Kysely<LucidDb>) => ({
	document: db
		.selectFrom("lucid_document__articles")
		.select(["id", "order"])
		.executeTakeFirstOrThrow(),
	version: db
		.selectFrom("lucid_document__articles__ver")
		.select(["content_id", "promoted_from"])
		.executeTakeFirstOrThrow(),
	brick: db
		.selectFrom("lucid_document__articles__hero")
		.select(["document_version_id", "position"])
		.executeTakeFirstOrThrow(),
	plugin: db
		.selectFrom("plugin_type_contract_notes")
		.select(["id", "message"])
		.executeTakeFirstOrThrow(),
});
type Queries = ReturnType<typeof selectRows>;
type DocumentQuery = Assert<
	Equal<Awaited<Queries["document"]>, { id: number; order: string | null }>
>;
type VersionQuery = Assert<
	Equal<
		Awaited<Queries["version"]>,
		{ content_id: string; promoted_from: number | null }
	>
>;
type BrickQuery = Assert<
	Equal<
		Awaited<Queries["brick"]>,
		{ document_version_id: number; position: number }
	>
>;
type PluginQuery = Assert<
	Equal<Awaited<Queries["plugin"]>, { id: number; message: string }>
>;

export type DynamicTableContractAssertions = [
	DocumentOrder,
	VersionContent,
	VersionSource,
	BrickPosition,
	FieldsLocale,
	RepeaterParent,
	AugmentedRow,
	DocumentQuery,
	VersionQuery,
	BrickQuery,
	PluginQuery,
];
