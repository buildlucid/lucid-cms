import collections from "../../../libs/collection/collections.js";
import { normalizeRelationCollections } from "../../../libs/collection/custom-fields/fields/relation/utils/normalize-relation-collections.js";
import type CollectionDefinition from "../../../libs/collection/definitions/collection/index.js";
import { getFieldSetState } from "../../../libs/collection/definitions/fields/index.js";
import prefixGeneratedColName from "../../../libs/collection/helpers/prefix-generated-column-name.js";
import primeRuntimeSchemas from "../../../libs/collection/schema/runtime/prime-runtime-schemas.js";
import {
	getBricksTableSchema,
	getTableNames,
} from "../../../libs/collection/schema/runtime/runtime-schema-selectors.js";
import type {
	CollectionSchemaColumn,
	CollectionSchemaTable,
} from "../../../libs/collection/schema/types.js";
import type {
	DocumentVersionType,
	LucidBrickTableName,
} from "../../../libs/db/tables/index.js";
import { copy } from "../../../libs/i18n/index.js";
import { ExternalScopes } from "../../../libs/permission/external-scopes.js";
import type { DocumentRefVersionTypeResolver } from "../../../libs/refs/documents/types.js";
import type {
	QueryParamFilterCondition,
	QueryParamFilterGroups,
	QueryParamFilters,
} from "../../../types/query-params.js";
import {
	groupDocumentFilterConditions,
	type RelationDocumentFilter,
} from "../../../utils/helpers/group-document-filters.js";
import type {
	ServiceFn,
	ServiceResponse,
} from "../../../utils/services/types.js";
import checkFilterKeys from "../checks/check-filter-keys.js";

type RelationFilterDescriptor = {
	path: string;
	targetCollectionKeys: string[];
	relation: RelationDocumentFilter["relation"];
};

export type PendingRelationDocumentFilter = {
	targetCollectionKey: string;
	relation: RelationDocumentFilter["relation"];
	/** Conditions keyed as the target collection reads them. */
	conditions: QueryParamFilterCondition[];
	/** The same conditions' keys as the caller wrote them. */
	sourceKeys: string[];
};

type RelationDocumentFilterPlan = {
	filters: RelationDocumentFilter[];
	filterOr: RelationDocumentFilter[][];
	relationCollectionDefaults: ReadonlyMap<string, string>;
	/** The source filter keys that reach through a relation, which these plans handle. */
	traversalKeys: ReadonlySet<string>;
};

type ResolvedRelationFilterTarget = {
	bricksTableSchema: CollectionSchemaTable<LucidBrickTableName>[];
	tables: RelationDocumentFilter["target"]["tables"];
	versionType: RelationDocumentFilter["target"]["versionType"];
	relationCollectionDefaults: ReadonlyMap<string, string>;
};

const isPrefixedFieldColumn = (
	column: CollectionSchemaColumn,
): column is CollectionSchemaColumn & { name: `_${string}` } =>
	column.source === "field" && column.name.startsWith("_");

const collectionBricks = (collection: CollectionDefinition) => [
	...(collection.config.bricks?.fixed ?? []),
	...(collection.config.bricks?.builder ?? []),
];

/** Builds the public filter path for a relation field: `fields.<field>` or `bricks.<brick>.<field>`. */
const relationFilterPath = (
	schema: CollectionSchemaTable<LucidBrickTableName>,
	fieldKey: string,
): string =>
	schema.key.brick
		? ["bricks", schema.key.brick, fieldKey].join(".")
		: ["fields", fieldKey].join(".");

/** Resolves relation field paths and allowed target collections from source config. */
const relationFilterDescriptors = (
	collection: CollectionDefinition,
	bricksTableSchema: CollectionSchemaTable<LucidBrickTableName>[],
): RelationFilterDescriptor[] => {
	const bricks = collectionBricks(collection);
	const descriptors: RelationFilterDescriptor[] = [];

	for (const schema of bricksTableSchema) {
		const fieldPath = schema.key.fieldPath;
		const fieldKey = fieldPath?.[fieldPath.length - 1];
		if (!fieldKey) continue;

		const builder = schema.key.brick
			? bricks.find((brick) => brick.key === schema.key.brick)
			: collection;
		const field = builder
			? getFieldSetState(builder).fields.get(fieldKey)
			: undefined;
		if (field?.config.type !== "relation") continue;

		const collectionKeyColumn = schema.columns.find(
			(column): column is CollectionSchemaColumn & { name: `_${string}` } =>
				isPrefixedFieldColumn(column) &&
				column.name === prefixGeneratedColName("collection_key"),
		);
		const documentIdColumn = schema.columns.find(
			(column): column is CollectionSchemaColumn & { name: `_${string}` } =>
				isPrefixedFieldColumn(column) &&
				column.name === prefixGeneratedColName("document_id"),
		);
		if (!collectionKeyColumn || !documentIdColumn) {
			continue;
		}

		descriptors.push({
			path: relationFilterPath(schema, fieldKey),
			targetCollectionKeys: normalizeRelationCollections(
				field.config.collection,
			),
			relation: {
				table: schema.name,
				collectionKeyColumn: collectionKeyColumn.name,
				documentIdColumn: documentIdColumn.name,
			},
		});
	}

	return descriptors.sort(
		(left, right) => right.path.length - left.path.length,
	);
};

const collectionDefaultsFromDescriptors = (
	descriptors: RelationFilterDescriptor[],
): ReadonlyMap<string, string> =>
	new Map(
		descriptors.flatMap((descriptor) => {
			const defaultCollectionKey = descriptor.targetCollectionKeys[0];
			return defaultCollectionKey
				? ([[descriptor.path, defaultCollectionKey]] as const)
				: [];
		}),
	);

const groupConditions = (
	descriptors: RelationFilterDescriptor[],
	conditions?: QueryParamFilterCondition[],
): PendingRelationDocumentFilter[] => {
	if (!conditions || conditions.length === 0) return [];
	const grouped = new Map<string, PendingRelationDocumentFilter>();

	for (const condition of conditions) {
		for (const descriptor of descriptors) {
			const prefix = `${descriptor.path}.`;
			if (!condition.key.startsWith(prefix)) continue;

			const traversal = condition.key.slice(prefix.length);
			const separatorIndex = traversal.indexOf(".");
			const possibleCollectionKey = traversal.slice(
				0,
				separatorIndex === -1 ? undefined : separatorIndex,
			);
			// Explicit collection segments win; paths that go straight to `fields` or `bricks` use the first configured target.
			const hasExplicitCollection =
				separatorIndex !== -1 &&
				possibleCollectionKey !== "fields" &&
				possibleCollectionKey !== "bricks" &&
				descriptor.targetCollectionKeys.includes(possibleCollectionKey);
			const targetCollectionKey = hasExplicitCollection
				? possibleCollectionKey
				: descriptor.targetCollectionKeys[0];
			const targetFilterKey = hasExplicitCollection
				? traversal.slice(separatorIndex + 1)
				: traversal;
			if (!targetCollectionKey || !targetFilterKey) break;

			const groupKey = `${descriptor.relation.table}:${targetCollectionKey}`;
			const pending = grouped.get(groupKey) ?? {
				targetCollectionKey,
				relation: descriptor.relation,
				conditions: [],
				sourceKeys: [],
			};
			pending.conditions.push({
				...condition,
				key: targetFilterKey,
			});
			pending.sourceKeys.push(condition.key);
			grouped.set(groupKey, pending);
			break;
		}
	}

	return Array.from(grouped.values());
};

/** Relation-field filter paths such as `fields.author` or `bricks.hero.featured`, ordered longest first. */
export const relationFilterPaths = (
	collection: CollectionDefinition,
	bricksTableSchema: CollectionSchemaTable<LucidBrickTableName>[],
): string[] =>
	relationFilterDescriptors(collection, bricksTableSchema).map(
		(descriptor) => descriptor.path,
	);

/** Groups traversal conditions that must match the same related document. */
export const groupRelationDocumentFilterConditions = (props: {
	collection: CollectionDefinition;
	bricksTableSchema: CollectionSchemaTable<LucidBrickTableName>[];
	conditions?: QueryParamFilterCondition[];
}): PendingRelationDocumentFilter[] =>
	groupConditions(
		relationFilterDescriptors(props.collection, props.bricksTableSchema),
		props.conditions,
	);

const filterConditions = (
	filters?: QueryParamFilters,
): QueryParamFilterCondition[] | undefined =>
	filters
		? Object.entries(filters).map(([key, filter]) => ({ key, ...filter }))
		: undefined;

/** Plans each pending relation filter against its target, naming the source keys the target can't filter by. */
const buildResolvedFilters = (props: {
	pending: PendingRelationDocumentFilter[];
	targets: Map<string, ResolvedRelationFilterTarget>;
}): { filters: RelationDocumentFilter[]; unknownKeys: string[] } => {
	const filters: RelationDocumentFilter[] = [];
	const unknownKeys: string[] = [];

	for (const pending of props.pending) {
		const target = props.targets.get(pending.targetCollectionKey);
		if (!target) continue;

		const grouped = groupDocumentFilterConditions(
			target.bricksTableSchema,
			pending.conditions,
			{
				relationCollectionDefaults: target.relationCollectionDefaults,
			},
		);
		for (const [index, condition] of pending.conditions.entries()) {
			const sourceKey = pending.sourceKeys[index];
			if (
				sourceKey !== undefined &&
				grouped.unknownKeys.includes(condition.key)
			) {
				unknownKeys.push(sourceKey);
			}
		}
		if (
			grouped.documentFilters.length === 0 &&
			grouped.brickFilters.length === 0
		) {
			continue;
		}

		filters.push({
			relation: pending.relation,
			target: {
				collectionKey: pending.targetCollectionKey,
				versionType: target.versionType,
				tables: target.tables,
				documentFilters: grouped.documentFilters,
				brickFilters: grouped.brickFilters,
			},
		});
	}

	return { filters, unknownKeys };
};

/**
 * Resolves one-hop relation traversal filters into repository-ready table plans.
 * Target schemas are primed once per request and reused across AND/OR groups.
 */
const resolveRelationDocumentFilters: ServiceFn<
	[
		{
			collection: CollectionDefinition;
			bricksTableSchema: CollectionSchemaTable<LucidBrickTableName>[];
			filter?: QueryParamFilters;
			filterOr?: QueryParamFilterGroups;
			relationVersionType: Exclude<DocumentVersionType, "revision">;
			resolveVersionType?: DocumentRefVersionTypeResolver;
			allowedCollectionKeys?: string[];
		},
	],
	RelationDocumentFilterPlan
> = async (context, data): ServiceResponse<RelationDocumentFilterPlan> => {
	const descriptors = relationFilterDescriptors(
		data.collection,
		data.bricksTableSchema,
	);
	const relationCollectionDefaults =
		collectionDefaultsFromDescriptors(descriptors);
	const filters = groupConditions(descriptors, filterConditions(data.filter));
	const filterOr = (data.filterOr ?? []).map((conditions) =>
		groupConditions(descriptors, conditions),
	);
	const pending = [...filters, ...filterOr.flat()];
	const traversalKeys = new Set(pending.flatMap((filter) => filter.sourceKeys));
	const targetCollectionKeys = Array.from(
		new Set(pending.map((filter) => filter.targetCollectionKey)),
	);
	if (data.allowedCollectionKeys !== undefined) {
		const allowedCollectionKeys = new Set(data.allowedCollectionKeys);
		const missingScopes = targetCollectionKeys
			.filter((collectionKey) => !allowedCollectionKeys.has(collectionKey))
			.map((collectionKey) => ExternalScopes.DocumentRead(collectionKey));

		if (missingScopes.length > 0) {
			return {
				error: {
					type: "forbidden",
					code: "insufficient_scope",
					name: copy("server:core.integrations.scopes.error.name"),
					message: copy("server:core.integrations.scopes.missing.message", {
						data: {
							requiredScopes: missingScopes.join(", "),
							missingScopes: missingScopes.join(", "),
						},
					}),
					status: 403,
				},
				data: undefined,
			};
		}
	}

	if (targetCollectionKeys.length === 0) {
		return {
			error: undefined,
			data: {
				filters: [],
				filterOr: filterOr.map(() => []),
				relationCollectionDefaults,
				traversalKeys,
			},
		};
	}

	const primeSchemasRes = await primeRuntimeSchemas(context, {
		collectionKeys: targetCollectionKeys,
	});
	if (primeSchemasRes.error) return primeSchemasRes;

	const targetResults = await Promise.all(
		targetCollectionKeys.map(async (collectionKey) => {
			const [bricksTableSchemaRes, tableNamesRes] = await Promise.all([
				getBricksTableSchema(context, collectionKey),
				getTableNames(context, collectionKey),
			]);
			if (bricksTableSchemaRes.error) return bricksTableSchemaRes;
			if (tableNamesRes.error) return tableNamesRes;
			const targetCollectionRes = await collections.getSingle(context, {
				key: collectionKey,
			});
			if (targetCollectionRes.error) return targetCollectionRes;

			return {
				error: undefined,
				data: {
					collectionKey,
					bricksTableSchema: bricksTableSchemaRes.data,
					relationCollectionDefaults: collectionDefaultsFromDescriptors(
						relationFilterDescriptors(
							targetCollectionRes.data,
							bricksTableSchemaRes.data,
						),
					),
					tables: {
						document: tableNamesRes.data.document,
						versions: tableNamesRes.data.version,
					},
					versionType:
						data.resolveVersionType?.({
							table: tableNamesRes.data.document,
							collectionKey,
						}) ?? data.relationVersionType,
				},
			};
		}),
	);

	const targets = new Map<string, ResolvedRelationFilterTarget>();
	for (const targetResult of targetResults) {
		if (targetResult.error) return targetResult;
		targets.set(targetResult.data.collectionKey, targetResult.data);
	}

	const resolved = buildResolvedFilters({ pending: filters, targets });
	const resolvedOr = filterOr.map((group) =>
		buildResolvedFilters({ pending: group, targets }),
	);
	const filterKeysRes = checkFilterKeys([
		...resolved.unknownKeys,
		...resolvedOr.flatMap((group) => group.unknownKeys),
	]);
	if (filterKeysRes.error) return filterKeysRes;

	return {
		error: undefined,
		data: {
			filters: resolved.filters,
			filterOr: resolvedOr.map((group) => group.filters),
			relationCollectionDefaults,
			traversalKeys,
		},
	};
};

export default resolveRelationDocumentFilters;
