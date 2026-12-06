import type z from "zod";
import filterReadableData from "../../../../libs/collection/field-access/filter-readable-data.js";
import getContentAccess from "../../../../libs/collection/field-access/get-content-access.js";
import type { FieldAccessActor } from "../../../../libs/collection/field-access/types.js";
import { copy } from "../../../../libs/i18n/index.js";
import type { Actor } from "../../../../libs/permission/actor.js";
import type { ServiceFn } from "../../../../utils/services/types.js";
import getRequestLink from "../../../requests/helpers/get-request-link.js";
import getSingleWithRefs from "../../content/get-single-with-refs.js";
import getEditLink from "../../helpers/get-edit-link.js";
import projectEditableDocument from "../../helpers/project-editable-document.js";
import readDocumentContent from "../../helpers/read-document-content.js";
import resolveContentLocale from "../../helpers/resolve-content-locale.js";
import { projectRefs, projectRoute } from "../helpers/project-document.js";
import projectMeta from "../helpers/project-meta.js";
import projectTranslations from "../helpers/project-translations.js";
import resolveVersion from "./resolve-version.js";
import type { agentInputSchema, outputSchema } from "./schema.js";

/** Reads document versions and request proposals as selected fields and bricks in the shape accepted by write tools. */
const getDocument: ServiceFn<
	[
		{
			input: z.output<typeof agentInputSchema>;
			allowedCollectionKeys: string[];
			/** Who is reading, for `afterFetch` hooks and pinned version access. */
			actor: Actor;
			/** Reads `request:ID` and `version:ID` versions, available only to agent tools. */
			pinnedVersions?: boolean;
			/** Whose field permissions hide unreadable content, with external integrations reading every field their scopes allow. */
			reader?: FieldAccessActor;
		},
	],
	{ output: z.output<typeof outputSchema> }
> = async (context, props) => {
	const { input } = props;
	const collection = context.config.collections.find(
		(candidate) =>
			candidate.key === input.collectionKey &&
			props.allowedCollectionKeys.includes(candidate.key),
	);
	if (!collection) {
		return {
			error: {
				type: "basic",
				message: copy("server:core.collections.not.found.message"),
				status: 404,
			},
			data: undefined,
		};
	}

	const localeRes = resolveContentLocale(
		context,
		collection,
		input.contentLocale,
	);
	if (localeRes.error) return localeRes;
	const contentLocale = localeRes.data;

	const versionRes = props.pinnedVersions
		? await resolveVersion(context, {
				collectionKey: input.collectionKey,
				collectionLabel:
					context.translate(collection.getData.details.labels.singular) ??
					collection.key,
				documentId: input.documentId,
				version: input.version,
				actor: props.actor,
			})
		: undefined;
	if (versionRes?.error) return versionRes;
	const pinned = versionRes?.data;
	const requestId = pinned?.requestId ?? null;

	//* bricks come from the editable content below; the content read still includes them for their refs
	const documentRes = await getSingleWithRefs(context, {
		collectionKey: input.collectionKey,
		versionType: pinned?.versionType ?? input.version,
		versionId: pinned?.versionId ?? undefined,
		includeRequestVersions: requestId !== null,
		query: {
			include: input.include,
			filter: { id: { value: input.documentId } },
		},
		allowedCollectionKeys: props.allowedCollectionKeys,
		reader: props.reader,
		actor: props.actor,
	});
	if (documentRes.error) return documentRes;

	const contentRes = await readDocumentContent(context, {
		collectionKey: input.collectionKey,
		id: input.documentId,
		version: pinned?.versionType ?? input.version,
		versionId: pinned?.versionId ?? undefined,
	});
	if (contentRes.error) return contentRes;

	const projected = projectEditableDocument(
		{ collection, localization: context.config.localization },
		{
			data: filterReadableData(
				collection,
				getContentAccess(collection, props.reader),
				contentRes.data.data,
				contentRes.data.stored,
			),
			contentLocale,
			fieldKeys: input.fieldKeys,
			includeBricks: input.include?.includes("bricks") === true,
			bricksPage: input.bricksPage,
			bricksPerPage: input.bricksPerPage,
		},
	);
	if (projected.error) return projected;

	const translations = input.translations
		? projectTranslations({
				collection,
				localization: context.config.localization,
				access: getContentAccess(collection, props.reader),
				content: contentRes.data.stored,
			})
		: undefined;

	const document = documentRes.data.document;
	const metaRes = document.meta
		? await projectMeta(context, { meta: document.meta })
		: undefined;
	if (metaRes?.error) return metaRes;

	return {
		error: undefined,
		data: {
			output: {
				data: {
					id: document.id,
					collectionKey: document.collectionKey,
					version: document.version,
					requestId,
					route: projectRoute(document.route, contentLocale),
					fields: projected.data.fields,
					bricks: projected.data.bricks,
					...(metaRes && { meta: metaRes.data }),
					...(translations && { translations }),
					links: {
						edit:
							requestId !== null
								? getRequestLink(context, requestId, {
										collectionKey: input.collectionKey,
										documentId: document.id,
									})
								: getEditLink(
										context,
										input.collectionKey,
										pinned?.versionType ?? input.version,
										document.id,
										pinned?.versionId ?? undefined,
									),
					},
				},
				meta: {
					collectionKey: input.collectionKey,
					version: input.version,
					contentLocale,
					brickPagination: projected.data.brickPagination,
					...(documentRes.data.refs && {
						refs: projectRefs(documentRes.data.refs),
					}),
				},
			},
		},
	};
};

export default getDocument;
