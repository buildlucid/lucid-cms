import constants from "../../../constants/constants.js";
import type { CollectionDocument, Refs } from "../../../exports/types.js";
import collections from "../../../libs/collection/collections.js";
import type { FieldAccessActor } from "../../../libs/collection/field-access/types.js";
import {
	getBricksTableSchema,
	getTableNames,
} from "../../../libs/collection/schema/runtime/runtime-schema-selectors.js";
import type { DocumentVersionType } from "../../../libs/db/tables/index.js";
import { documentsFormatter } from "../../../libs/formatters/index.js";
import executeHooks from "../../../libs/hooks/execute-hooks.js";
import { copy } from "../../../libs/i18n/index.js";
import type { Actor } from "../../../libs/permission/actor.js";
import { DocumentsRepository } from "../../../libs/repositories/index.js";
import type { ContentGetSingleQueryParams } from "../../../schemas/documents.js";
import {
	getBaseUrl,
	groupDocumentFilterConditions,
	groupDocumentFilters,
} from "../../../utils/helpers/index.js";
import type {
	ServiceContext,
	ServiceResponse,
} from "../../../utils/services/types.js";
import getDocumentBricks from "../../documents-bricks/get-multiple.js";
import authorizePreview from "../../preview-sessions/authorize.js";
import readPreviewDraft from "../../preview-sessions/helpers/read-draft.js";
import type { PreviewSessionDocumentTarget } from "../../preview-sessions/types.js";
import checkFilterKeys from "../checks/check-filter-keys.js";
import collectDocumentRefTargets from "../helpers/collect-document-ref-targets.js";
import resolveDocumentIncludes from "../helpers/resolve-document-includes.js";
import resolveRelationDocumentFilters from "../helpers/resolve-relation-document-filters.js";
import resolveRelationVersionType from "../helpers/resolve-relation-version-type.js";
import validateContentVersionTarget from "../helpers/validate-content-version-target.js";
import type { ContentDocumentVersionInput } from "./types.js";

export type ContentDocumentsGetSingleWithRefsInput<
	TCollectionKey extends string = string,
> = {
	collectionKey: TCollectionKey;
	query: ContentGetSingleQueryParams;
	allowedCollectionKeys?: string[];
	/** Whose field permissions apply to refs; omitted for Content API and integration reads. */
	reader?: FieldAccessActor;
	/** Who is reading, passed to `afterFetch` hooks. */
	actor: Actor;
} & ContentDocumentVersionInput<TCollectionKey>;

type ContentDocumentsGetSingleWithRefsService = <TCollectionKey extends string>(
	context: ServiceContext,
	data: ContentDocumentsGetSingleWithRefsInput<TCollectionKey>,
) => ServiceResponse<{
	document: CollectionDocument<TCollectionKey>;
	refs?: Refs;
}>;

/** Fetches stored content with all translations and separate `refs` for agent tools and previews, leaving resolved Content API reads to `getSingle`. */
const getSingleWithRefs: ContentDocumentsGetSingleWithRefsService = async <
	TCollectionKey extends string,
>(
	context: ServiceContext,
	data: ContentDocumentsGetSingleWithRefsInput<TCollectionKey>,
): ServiceResponse<{
	document: CollectionDocument<TCollectionKey>;
	refs?: Refs;
}> => {
	const versionTargetRes = await validateContentVersionTarget({
		versionType: data.versionType,
		versionId: data.versionId,
	});
	if (versionTargetRes.error) return versionTargetRes;

	let versionType: DocumentVersionType = data.versionType;
	let versionId = versionTargetRes.data.versionId;
	let preview: PreviewSessionDocumentTarget | undefined;

	//* Preview tokens may override the explicit version for this collection.
	if (data.preview !== undefined) {
		const previewRes = await authorizePreview(context, {
			token: data.preview,
			collectionKey: data.collectionKey,
			versionType,
			versionId,
		});
		if (previewRes.error) return previewRes;
		preview = previewRes.data;
		//* Entry targets stay document-scoped; auxiliary targets use their mapped version.
		if (preview.mode === "scoped" && preview.target === "entry") {
			versionType = preview.entry.versionType;
			versionId = preview.entry.versionId;
		} else {
			versionType = preview.versionType;
			versionId = preview.versionId;
		}
	}

	const requestVersion =
		versionType ===
			constants.collectionBuilder.publishing.proposalVersionType ||
		versionType === constants.collectionBuilder.publishing.snapshotVersionType;
	if (
		requestVersion &&
		!data.includeRequestVersions &&
		!(preview?.mode === "scoped" && preview.target === "entry")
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

	const Documents = new DocumentsRepository(context.db);

	const collectionRes = await collections.getSingle(context, {
		key: data.collectionKey,
	});
	if (collectionRes.error) return collectionRes;

	const bricksTableSchemaRes = await getBricksTableSchema(
		context,
		data.collectionKey,
	);
	if (bricksTableSchemaRes.error) return bricksTableSchemaRes;

	const tableNameRes = await getTableNames(context, data.collectionKey);
	if (tableNameRes.error) return tableNameRes;

	const query: ContentGetSingleQueryParams = {
		...data.query,
		filter: {
			...data.query.filter,
			//* Always exclude deleted documents from content reads.
			isDeleted: {
				value: context.config.db.getDefault("boolean", "false"),
			},
			...(preview?.mode === "scoped" && preview.target === "entry"
				? { id: { value: preview.entry.documentId } }
				: {}),
		},
	};
	const include = resolveDocumentIncludes(query.include);
	const relationVersionTypeRes = await resolveRelationVersionType(context, {
		collectionKey: data.collectionKey,
		versionType,
	});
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

	const documentRes = await Documents.selectSingleFiltered(
		{
			version: versionType,
			versionId,
			query,
			documentFilters,
			filterOr,
			brickFilters,
			relationDocumentFilters: relationFiltersRes.data.filters,
			collection: collectionRes.data,
			config: context.config,
			relationVersionType: relationVersionTypeRes.data.versionType,
			//* pending documents are readable only through their request's versions
			pending: requestVersion ? undefined : false,
			tables: { versions: tableNameRes.data.version },
		},
		{ tableName: tableNameRes.data.document },
	);
	if (documentRes.error) return documentRes;
	if (!documentRes.data?.version_id) {
		return {
			error: {
				message: copy("server:core.documents.not.found.message"),
				status: 404,
				code: "document_not_found",
			},
			data: undefined,
		};
	}

	//* the builder preview's unsaved edits replace the stored content of its entry document
	const draftRes = preview
		? await readPreviewDraft(context, {
				preview,
				collectionKey: data.collectionKey,
				documentId: documentRes.data.id,
				versionId: documentRes.data.version_id,
				contentId: documentRes.data.version_content_id,
			})
		: undefined;
	if (draftRes?.error) return draftRes;

	const bricksRes = await getDocumentBricks(context, {
		versionId: documentRes.data.version_id,
		collectionKey: collectionRes.data.key,
		versionType: relationVersionTypeRes.data.versionType,
		resolveVersionType: relationVersionTypeRes.data.resolveVersionType,
		includeBricks: include.bricks,
		refResources: include.refs,
		content: true,
		allowedDocumentCollectionKeys: data.allowedCollectionKeys,
		refTargets: collectDocumentRefTargets({
			documents: [documentRes.data],
			includeMeta: include.meta,
		}),
		reader: data.reader,
		draft: draftRes?.data,
	});
	if (bricksRes.error) return bricksRes;

	const baseUrl = getBaseUrl(context);
	const document = documentsFormatter.formatSingle({
		document: documentRes.data,
		collection: collectionRes.data,
		bricks: bricksRes.data.bricks,
		fields: bricksRes.data.fields,
		config: context.config,
		host: baseUrl,
		mediaOptions: {
			host: baseUrl,
			context,
			defaultLocale: context.config.localization.defaultLocale,
			locales: context.config.localization.locales,
		},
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
				documents: [document],
			},
		},
	);
	if (afterFetchRes.error) return afterFetchRes;

	return {
		error: undefined,
		data: {
			document: documentsFormatter.formatContentSingle({
				document: afterFetchRes.data.documents[0] ?? document,
				collectionKey: data.collectionKey,
				collection: collectionRes.data,
				include: {
					bricks: include.bricks,
					meta: include.meta,
				},
				preview: preview !== undefined,
			}),
			refs: include.refs !== null ? (bricksRes.data.refs ?? {}) : undefined,
		},
	};
};

export default getSingleWithRefs;
