import constants from "../../../constants/constants.js";
import type { CollectionDocument, Refs } from "../../../exports/types.js";
import collections from "../../../libs/collection/collections.js";
import type { FieldAccessActor } from "../../../libs/collection/field-access/types.js";
import {
	getBricksTableSchema,
	getDocumentFieldsTableSchema,
	getTableNames,
} from "../../../libs/collection/schema/runtime/runtime-schema-selectors.js";
import type { DocumentVersionType } from "../../../libs/db/tables/index.js";
import formatter, {
	documentsFormatter,
} from "../../../libs/formatters/index.js";
import executeHooks from "../../../libs/hooks/execute-hooks.js";
import { copy } from "../../../libs/i18n/index.js";
import type { Actor } from "../../../libs/permission/actor.js";
import { DocumentsRepository } from "../../../libs/repositories/index.js";
import type { ContentGetMultipleQueryParams } from "../../../schemas/documents.js";
import {
	getBaseUrl,
	groupDocumentFilterConditions,
	groupDocumentFilters,
} from "../../../utils/helpers/index.js";
import type {
	ServiceContext,
	ServiceResponse,
} from "../../../utils/services/types.js";
import buildDraftTables from "../../documents-bricks/helpers/build-draft-tables.js";
import authorizePreview from "../../preview-sessions/authorize.js";
import readPreviewDraft from "../../preview-sessions/helpers/read-draft.js";
import type { PreviewSessionCollectionTarget } from "../../preview-sessions/types.js";
import checkFilterAccess from "../checks/check-filter-access.js";
import checkFilterKeys from "../checks/check-filter-keys.js";
import checkSortKeys from "../checks/check-sort-keys.js";
import collectDocumentRefTargets from "../helpers/collect-document-ref-targets.js";
import resolveDocumentIncludes from "../helpers/resolve-document-includes.js";
import resolveDocumentRefs from "../helpers/resolve-document-refs.js";
import resolveRelationDocumentFilters from "../helpers/resolve-relation-document-filters.js";
import resolveRelationVersionType from "../helpers/resolve-relation-version-type.js";
import validateContentVersionTarget from "../helpers/validate-content-version-target.js";
import type { ContentDocumentVersionInput } from "./types.js";

export type ContentDocumentsGetMultipleWithRefsInput<
	TCollectionKey extends string = string,
> = {
	collectionKey: TCollectionKey;
	query: ContentGetMultipleQueryParams;
	allowedCollectionKeys?: string[];
	/** Whose field permissions apply to fields, filters, sorts and refs; omitted for Content API and integration reads. */
	reader?: FieldAccessActor;
	/** Who is reading, passed to `afterFetch` hooks. */
	actor: Actor;
} & ContentDocumentVersionInput<TCollectionKey>;

type ContentDocumentsGetMultipleWithRefsResult<
	TCollectionKey extends string = string,
> = {
	documents: CollectionDocument<TCollectionKey>[];
	count: number;
	refs?: Refs;
};

type ContentDocumentsGetMultipleWithRefsService = <
	TCollectionKey extends string,
>(
	context: ServiceContext,
	data: ContentDocumentsGetMultipleWithRefsInput<TCollectionKey>,
) => ServiceResponse<ContentDocumentsGetMultipleWithRefsResult<TCollectionKey>>;

/** Fetches stored documents with all translations and separate `refs` for agent tools and full related document reads, leaving resolved Content API reads to `getMultiple`. */
const getMultipleWithRefs: ContentDocumentsGetMultipleWithRefsService = async <
	TCollectionKey extends string,
>(
	context: ServiceContext,
	data: ContentDocumentsGetMultipleWithRefsInput<TCollectionKey>,
): ServiceResponse<
	ContentDocumentsGetMultipleWithRefsResult<TCollectionKey>
> => {
	const versionTargetRes = await validateContentVersionTarget({
		versionType: data.versionType,
		versionId: data.versionId,
	});
	if (versionTargetRes.error) return versionTargetRes;

	let versionType: DocumentVersionType = data.versionType;
	let versionId = versionTargetRes.data.versionId;
	let preview: PreviewSessionCollectionTarget | undefined;

	//* Preview tokens may override the explicit version for this collection.
	if (data.preview !== undefined) {
		const previewRes = await authorizePreview(context, {
			token: data.preview,
			collectionKey: data.collectionKey,
			versionType,
			versionId,
		});
		if (previewRes.error) return previewRes;
		//* Entry targets cannot enumerate the previewed collection; auxiliary targets can.
		if (
			previewRes.data.mode === "scoped" &&
			previewRes.data.target === "entry"
		) {
			return {
				error: {
					type: "forbidden",
					code: "preview_scope",
					message: copy("server:core.documents.preview.scoped.message"),
					status: 403,
				},
				data: undefined,
			};
		}
		preview = previewRes.data;
		versionType = preview.versionType;
		versionId = preview.versionId;
	}

	if (
		versionType ===
			constants.collectionBuilder.publishing.proposalVersionType ||
		versionType === constants.collectionBuilder.publishing.snapshotVersionType
	) {
		return {
			error: {
				type: "authorization",
				code: "preview_scope",
				message: copy("server:core.documents.version.request.only"),
				status: 403,
			},
			data: undefined,
		};
	}

	const [collectionRes, collectionsRes] = await Promise.all([
		collections.getSingle(context, { key: data.collectionKey }),
		collections.getAll(context, {}),
	]);
	if (collectionRes.error) return collectionRes;
	if (collectionsRes.error) return collectionsRes;

	const Document = new DocumentsRepository(context.db);

	const bricksTableSchemaRes = await getBricksTableSchema(
		context,
		data.collectionKey,
	);
	if (bricksTableSchemaRes.error) return bricksTableSchemaRes;

	const documentFieldsTableSchemaRes = await getDocumentFieldsTableSchema(
		context,
		data.collectionKey,
	);
	if (documentFieldsTableSchemaRes.error) return documentFieldsTableSchemaRes;
	const sortKeysRes = checkSortKeys(
		documentFieldsTableSchemaRes.data,
		data.query.sort,
	);
	if (sortKeysRes.error) return sortKeysRes;

	const filterAccessRes = checkFilterAccess({
		collection: collectionRes.data,
		collections: collectionsRes.data,
		bricksTableSchema: bricksTableSchemaRes.data,
		reader: data.reader,
		filter: data.query.filter,
		filterOr: data.query.filterOr,
		sortKeys: data.query.sort?.map((sort) => sort.key),
	});
	if (filterAccessRes.error) return filterAccessRes;

	const query: ContentGetMultipleQueryParams = {
		...data.query,
		filter: {
			...data.query.filter,
			//* Always exclude deleted documents from content reads.
			isDeleted: {
				value: context.config.db.getDefault("boolean", "false"),
			},
		},
	};
	const include = resolveDocumentIncludes(query.include);
	const [tableNameRes, relationVersionTypeRes] = await Promise.all([
		getTableNames(context, data.collectionKey),
		resolveRelationVersionType(context, {
			collectionKey: data.collectionKey,
			versionType,
		}),
	]);
	if (tableNameRes.error) return tableNameRes;
	if (relationVersionTypeRes.error) return relationVersionTypeRes;

	const relationFiltersRes = await resolveRelationDocumentFilters(context, {
		collection: collectionRes.data,
		bricksTableSchema: bricksTableSchemaRes.data,
		filter: query.filter,
		filterOr: query.filterOr,
		relationVersionType: relationVersionTypeRes.data.versionType,
		resolveVersionType: relationVersionTypeRes.data.resolveVersionType,
		allowedCollectionKeys: data.allowedCollectionKeys,
	});
	if (relationFiltersRes.error) return relationFiltersRes;
	const { documentFilters, brickFilters, unknownKeys } = groupDocumentFilters(
		bricksTableSchemaRes.data,
		query.filter,
		{
			relationCollectionDefaults:
				relationFiltersRes.data.relationCollectionDefaults,
			handledKeys: relationFiltersRes.data.traversalKeys,
		},
	);

	const filterOr = query.filterOr?.map((group, index) => ({
		...groupDocumentFilterConditions(bricksTableSchemaRes.data, group, {
			relationCollectionDefaults:
				relationFiltersRes.data.relationCollectionDefaults,
			handledKeys: relationFiltersRes.data.traversalKeys,
		}),
		relationDocumentFilters: relationFiltersRes.data.filterOr[index] ?? [],
	}));

	const filterKeysRes = checkFilterKeys([
		...unknownKeys,
		...(filterOr ?? []).flatMap((group) => group.unknownKeys),
	]);
	if (filterKeysRes.error) return filterKeysRes;

	const collectionFieldsTableSchemas = bricksTableSchemaRes.data.filter(
		(schema) => include.bricks || schema.key.brick === undefined,
	);
	const collectionFieldRelationTableSchemas =
		collectionFieldsTableSchemas.filter(
			(schema) => schema.type !== "document-fields",
		);

	const documentsRes = await Document.selectMultipleFiltered(
		{
			version: versionType,
			versionId,
			query,
			documentFilters,
			filterOr,
			brickFilters: brickFilters,
			relationDocumentFilters: relationFiltersRes.data.filters,
			collection: collectionRes.data,
			config: context.config,
			relationVersionType: relationVersionTypeRes.data.versionType,
			tables: {
				versions: tableNameRes.data.version,
				documentFields: tableNameRes.data.documentFields,
			},
			documentFieldsTableSchema: documentFieldsTableSchemaRes.data,
			documentFieldRelationTableSchemas: collectionFieldRelationTableSchemas,
			includeWorkflow: false,
		},
		{
			tableName: tableNameRes.data.document,
		},
	);
	if (documentsRes.error) return documentsRes;

	const storedRows = documentsRes.data?.[0] ?? [];

	//* the builder preview's unsaved edits replace its entry document's stored fields, though filters and sorting still match what's saved
	const entryRow = preview
		? storedRows.find((row) => row.id === preview.entry.documentId)
		: undefined;
	const entryVersionId = entryRow?.version_id;
	const draftRes =
		preview && entryRow && typeof entryVersionId === "number"
			? await readPreviewDraft(context, {
					preview,
					collectionKey: data.collectionKey,
					documentId: entryRow.id,
					versionId: entryVersionId,
					contentId: entryRow.version_content_id,
				})
			: undefined;
	if (draftRes?.error) return draftRes;

	const draftTables =
		draftRes?.data && entryRow && typeof entryVersionId === "number"
			? buildDraftTables({
					collection: collectionRes.data,
					documentId: entryRow.id,
					versionId: entryVersionId,
					draft: draftRes.data,
					bricksSchema: collectionFieldsTableSchemas,
					config: context.config,
				})
			: undefined;
	const documentRows = draftTables
		? storedRows.map((row) =>
				row === entryRow ? { ...row, ...draftTables } : row,
			)
		: storedRows;
	const baseUrl = getBaseUrl(context);

	const refsRes = await resolveDocumentRefs(context, {
		collection: collectionRes.data,
		collections: collectionsRes.data,
		brickSchema: collectionFieldsTableSchemas,
		responses: documentRows,
		versionType: relationVersionTypeRes.data.versionType,
		resolveVersionType: relationVersionTypeRes.data.resolveVersionType,
		refResources: include.refs,
		refTargets: collectDocumentRefTargets({
			documents: documentRows,
			includeMeta: include.meta,
		}),
		allowedDocumentCollectionKeys: data.allowedCollectionKeys,
		host: baseUrl,
		content: true,
		reader: data.reader,
	});
	if (refsRes.error) return refsRes;

	const documents = documentsFormatter.formatMultiple({
		documents: documentRows,
		collection: collectionRes.data,
		config: context.config,
		host: baseUrl,
		mediaOptions: {
			host: baseUrl,
			context,
			defaultLocale: context.config.localization.defaultLocale,
			locales: context.config.localization.locales,
		},
		hydratedRefs: refsRes.data.hydratedRefs,
		hasFields: true,
		hasBricks: include.bricks,
		bricksTableSchema: collectionFieldsTableSchemas,
		reader: data.reader,
	});

	const afterFetchRes = await executeHooks(
		context,
		{
			service: "documents",
			event: "afterFetch",
			config: context.config,
			collectionInstance: collectionRes.data,
		},
		{
			meta: {
				actor: data.actor,
				collection: collectionRes.data,
				collectionKey: data.collectionKey,
				collectionTableNames: tableNameRes.data,
			},
			data: {
				versionType,
				relationVersionType: relationVersionTypeRes.data.versionType,
				documents,
			},
		},
	);
	if (afterFetchRes.error) return afterFetchRes;

	return {
		error: undefined,
		data: {
			documents: documentsFormatter.formatContentMultiple({
				documents: afterFetchRes.data.documents,
				collectionKey: data.collectionKey,
				collection: collectionRes.data,
				include: {
					bricks: include.bricks,
					meta: include.meta,
				},
				preview: preview !== undefined,
			}),
			count: formatter.parseCount(documentsRes.data?.[1]?.count),
			refs: refsRes.data.refs,
		},
	};
};

export default getMultipleWithRefs;
