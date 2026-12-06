import { randomBytes } from "node:crypto";
import constants from "../../constants/constants.js";
import type {
	LucidAuth,
	PreviewMode,
	PreviewSessionUrlResponse,
} from "../../exports/types.js";
import collections from "../../libs/collection/collections.js";
import resolveCollectionLocalization from "../../libs/collection/helpers/resolve-collection-localization.js";
import type { DocumentVersionType } from "../../libs/db/tables/index.js";
import { copy } from "../../libs/i18n/index.js";
import { PreviewSessionsRepository } from "../../libs/repositories/index.js";
import {
	getSiteUrl,
	hashPreviewToken,
	normalizePreviewUrl,
	resolveDefaultPreviewUrl,
} from "../../utils/helpers/index.js";
import type { ServiceFn } from "../../utils/services/types.js";
import getContentDocument from "../documents/content/get-single-with-refs.js";
import validateContentVersionTarget from "../documents/helpers/validate-content-version-target.js";
import checkRequestVersionAccess from "../requests/helpers/check-request-version-access.js";
import resolvePreviewMode, {
	requiresPinnedPreviewVersion,
} from "./helpers/resolve-preview-mode.js";

const create: ServiceFn<
	[
		{
			collectionKey: string;
			documentId: number;
			versionType: DocumentVersionType;
			versionId?: number;
			mode?: PreviewMode;
			locale?: string;
			creator: LucidAuth;
		},
	],
	PreviewSessionUrlResponse
> = async (context, data) => {
	const versionTargetRes = await validateContentVersionTarget({
		versionType: data.versionType,
		versionId: data.versionId,
	});
	if (versionTargetRes.error) return versionTargetRes;

	const modeRes = await resolvePreviewMode({
		versionType: data.versionType,
		mode: data.mode,
	});
	if (modeRes.error) return modeRes;

	if (
		versionTargetRes.data.versionId !== undefined &&
		(data.versionType ===
			constants.collectionBuilder.publishing.proposalVersionType ||
			data.versionType ===
				constants.collectionBuilder.publishing.snapshotVersionType)
	) {
		const accessRes = await checkRequestVersionAccess(context, {
			collectionKey: data.collectionKey,
			documentId: data.documentId,
			versionId: versionTargetRes.data.versionId,
			user: data.creator,
		});
		if (accessRes.error) return accessRes;
	}

	const collectionRes = await collections.getSingle(context, {
		key: data.collectionKey,
	});
	if (collectionRes.error) return collectionRes;

	const preview = collectionRes.data.resolvedPreviewConfig;
	if (!preview?.enabled) {
		return {
			error: {
				type: "basic",
				message: copy("server:core.documents.preview.not.configured.message"),
				status: 404,
			},
			data: undefined,
		};
	}

	const documentRes = await getContentDocument(context, {
		collectionKey: data.collectionKey,
		versionType: data.versionType,
		versionId: versionTargetRes.data.versionId,
		includeRequestVersions: true,
		query: {
			filter: { id: { value: data.documentId } },
			include: ["bricks", "refs", "meta"],
		},
		actor: { type: "user", userId: data.creator.id },
	});
	if (documentRes.error) return documentRes;

	const sourceVersionId = documentRes.data.document.meta?.versionId;
	if (
		typeof sourceVersionId !== "number" ||
		!Number.isInteger(sourceVersionId)
	) {
		return {
			error: {
				type: "basic",
				message: copy("server:core.documents.version.not.found.message"),
				status: 404,
			},
			data: undefined,
		};
	}

	const canonicalDocument = {
		...documentRes.data.document,
		id: data.documentId,
		collectionKey: data.collectionKey,
		version: data.versionType,
	};
	const localization = resolveCollectionLocalization({
		localization: context.config.localization,
		collection: collectionRes.data,
	});
	const locale = data.locale?.trim() || localization.defaultLocale;
	const previewLocales = localization.enabled
		? localization.locales
		: [localization.defaultLocale];

	if (!previewLocales.includes(locale)) {
		return {
			error: {
				type: "basic",
				message: copy(
					"server:core.documents.preview.locale.not.supported.message",
					{ data: { locale: locale ?? "unassigned" } },
				),
				status: 400,
			},
			data: undefined,
		};
	}

	const routePath = canonicalDocument.route?.path;
	const path =
		typeof routePath === "string"
			? routePath
			: locale === null
				? null
				: (routePath?.[locale] ?? null);
	const token = randomBytes(32).toString("base64url");

	const siteUrl = getSiteUrl(context.config, locale);
	let resolvedUrl: string | URL | null;
	try {
		resolvedUrl = preview.url
			? await preview.url({
					document: canonicalDocument,
					env: context.env,
					locale,
					path,
				})
			: siteUrl
				? resolveDefaultPreviewUrl(siteUrl, path)
				: null;
	} catch {
		return {
			error: {
				type: "basic",
				message: copy("server:core.documents.preview.url.invalid.message"),
				status: 400,
			},
			data: undefined,
		};
	}
	if (resolvedUrl === null) {
		return { error: undefined, data: { url: null, expiresAt: null } };
	}

	const expiresAt = new Date(
		Date.now() +
			(preview.expiresInSeconds ??
				constants.collectionBuilder.previewExpirationSeconds) *
				1000,
	).toISOString();
	const normalizedUrlRes = await normalizePreviewUrl(resolvedUrl, token);
	if (normalizedUrlRes.error) return normalizedUrlRes;
	if (normalizedUrlRes.data === null) {
		return { error: undefined, data: { url: null, expiresAt: null } };
	}

	const PreviewSessions = new PreviewSessionsRepository(context.db);
	const createRes = await PreviewSessions.createSingle({
		data: {
			token_hash: hashPreviewToken(token),
			entry_collection_key: data.collectionKey,
			entry_document_id: data.documentId,
			entry_version_type: data.versionType,
			mode: modeRes.data,
			entry_version_id: requiresPinnedPreviewVersion(data.versionType)
				? sourceVersionId
				: null,
			expires_at: expiresAt,
			created_by: data.creator.id,
			created_at: new Date().toISOString(),
		},
		returning: ["id"],
		validation: { enabled: true },
	});
	if (createRes.error) return createRes;

	return {
		error: undefined,
		data: { url: normalizedUrlRes.data, expiresAt },
	};
};

export default create;
