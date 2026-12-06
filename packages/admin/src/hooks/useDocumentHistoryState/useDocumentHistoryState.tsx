import { useNavigate, useParams } from "@solidjs/router";
import type { DocumentVersion, UserRef } from "@types";
import { createEffect, createMemo, createSignal } from "solid-js";
import api from "@/services/api";
import userStore from "@/store/userStore/userStore";
import T from "@/translations";
import { formatRelationFilterValue } from "@/utils/document-filter-fields";
import {
	findDocumentAgentRef,
	findDocumentUserRef,
} from "@/utils/document-ref-helpers";
import { isInaccessibleError } from "@/utils/error-handling";
import helpers from "@/utils/helpers";
import { getLatestAccess } from "@/utils/requests";
import { getDocumentRoute, getRequestRoute } from "@/utils/route-helpers";
import type { RetentionInfo, TimelineGroup, TimelineItem } from "./types";
import { buildTimeline } from "./utils/build-timeline";
import { getDateGroupKey } from "./utils/date-group";

const PER_PAGE = 20;

export function useDocumentHistoryState() {
	const params = useParams();
	const navigate = useNavigate();

	const [revisionName, setRevisionName] = createSignal("");
	const [selectedItem, setSelectedItem] = createSignal<TimelineItem | null>(
		null,
	);
	const [restoreRevisionOpen, setRestoreRevisionOpen] = createSignal(false);

	// ------------------------------------------
	// Memos
	const collectionKey = createMemo(() => params.collectionKey || "");
	const documentId = createMemo(() =>
		params.documentId ? Number.parseInt(params.documentId, 10) : undefined,
	);
	const documentRef = createMemo(() => {
		const id = documentId();
		if (id === undefined) return undefined;
		return formatRelationFilterValue({ collectionKey: collectionKey(), id });
	});
	const canFetchRevisions = createMemo(() => documentId() !== undefined);
	const selectedVersion = createMemo(() => {
		const item = selectedItem();
		if (!item) return undefined;
		if (item.type === "latest") return "latest";
		if (item.type === "revision") return item.id;
		if (item.type === "snapshot") return item.id;
		if (item.type === "environment") return item.version;
		return undefined;
	});
	const selectedRequestTarget = createMemo(() => {
		const item = selectedItem();
		return item?.type === "environment" ? item.version : undefined;
	});
	// ------------------------------------------
	// Queries
	const collectionQuery = api.collections.useGetSingle({
		queryParams: {
			location: {
				collectionKey: collectionKey,
			},
		},
		enabled: () => !!collectionKey(),
		refetchOnWindowFocus: false,
	});
	const revisionsQuery = api.documents.useGetMultipleRevisions({
		queryParams: {
			location: {
				collectionKey: collectionKey,
				documentId: documentId,
			},
			perPage: PER_PAGE,
		},
		enabled: () => canFetchRevisions(),
		refetchOnWindowFocus: false,
	});
	const documentQuery = api.documents.useGetSingle({
		queryParams: {
			location: {
				collectionKey: collectionKey,
				id: documentId,
				version: "latest",
			},
			include: {
				bricks: false,
				"refs.users": true,
			},
		},
		enabled: () => canFetchRevisions(),
		refetchOnWindowFocus: false,
	});
	const selectedVersionDocumentQuery = api.documents.useGetSingle({
		queryParams: {
			location: {
				collectionKey: collectionKey,
				id: documentId,
				version: selectedVersion,
			},
			include: {
				bricks: true,
				refs: true,
			},
		},
		enabled: () => canFetchRevisions() && selectedVersion() !== undefined,
		refetchOnWindowFocus: false,
	});
	const requestsQuery = api.requests.useGetMultiple({
		queryParams: {
			filters: {
				document: documentRef,
				status: () => "open",
			},
			perPage: 6,
		},
		enabled: () =>
			canFetchRevisions() &&
			selectedRequestTarget() !== undefined &&
			collectionQuery.data?.data !== undefined &&
			userStore.get.hasPermission([collectionQuery.data.data.permissions.read])
				.all,
	});

	// ------------------------------------------
	// Memos
	const collection = createMemo(() => collectionQuery.data?.data);
	const revisions = createMemo(() => {
		const seen = new Set<number>();
		const loaded: DocumentVersion[] = [];
		for (const page of revisionsQuery.data?.pages ?? []) {
			for (const revision of page.data) {
				//* A new revision can shift an already loaded item onto the next page.
				if (seen.has(revision.id)) continue;
				seen.add(revision.id);
				loaded.push(revision);
			}
		}
		return loaded;
	});
	const latestAccess = createMemo(() => getLatestAccess(collection()));
	const isLoading = createMemo(() => {
		return (
			collectionQuery.isLoading ||
			revisionsQuery.isLoading ||
			documentQuery.isLoading
		);
	});
	//* Keep the page visible after a failed refresh.
	const isSuccess = createMemo(() => {
		return (
			collectionQuery.data !== undefined &&
			revisionsQuery.data !== undefined &&
			documentQuery.data !== undefined
		);
	});
	const isEmpty = createMemo(() => isSuccess() && revisions().length === 0);
	const collectionName = createMemo(
		() =>
			helpers.getLocaleValue({
				value: collection()?.details.labels.plural,
			}) || T()("common.collection"),
	);
	const collectionSingularName = createMemo(
		() =>
			helpers.getLocaleValue({
				value: collection()?.details.labels.singular,
			}) || T()("common.collection"),
	);
	const groupedRevisions = createMemo(() => {
		const groups: Map<string, DocumentVersion[]> = new Map();

		for (const revision of revisions()) {
			const dateKey = getDateGroupKey(revision.createdAt);
			const existing = groups.get(dateKey) || [];
			groups.set(dateKey, [...existing, revision]);
		}

		return Array.from(groups.entries()).map(([dateLabel, items]) => ({
			dateLabel,
			revisions: items,
		}));
	});
	const document = createMemo(() => documentQuery.data?.data);
	const collectionAccessError = createMemo(
		() => collectionQuery.isError && isInaccessibleError(collectionQuery.error),
	);
	const documentAccessError = createMemo(
		() => documentQuery.isError && isInaccessibleError(documentQuery.error),
	);
	/** Access errors redirect. Other initial load failures show a retry. */
	const isLoadingError = createMemo(
		() =>
			(collectionQuery.isLoadingError ||
				revisionsQuery.isLoadingError ||
				documentQuery.isLoadingError) &&
			!collectionAccessError() &&
			!documentAccessError(),
	);

	const timelineData = createMemo((): TimelineGroup[] => {
		return buildTimeline({ documentData: document(), revisions: revisions() });
	});
	const selectedCreatedByUser = createMemo(() => {
		return findDocumentUserRef(
			selectedVersionDocumentQuery.data?.refs,
			selectedItem()?.createdBy,
		) satisfies UserRef | undefined;
	});
	const selectedCreatedByAgent = createMemo(() =>
		findDocumentAgentRef(
			selectedVersionDocumentQuery.data?.refs,
			selectedItem()?.createdByRunId,
		),
	);
	const selectedRetention = createMemo((): RetentionInfo => {
		const item = selectedItem();
		const revisions = collection()?.revisions;
		const retentionDays = revisions?.enabled ? revisions.retentionDays : false;

		if (item?.type !== "revision") {
			return {
				state: "protected",
				label: T()("documents.revisions.retention.current.version.title"),
				description: T()(
					"documents.revisions.retention.current.version.description",
				),
			};
		}

		const referencedBy = Object.entries(document()?.versions ?? {})
			.filter(
				([key, version]) =>
					key !== "revision" && version?.promotedFrom === item.id,
			)
			.map(([key]) => key);

		if (referencedBy.length > 0) {
			return {
				state: "protected",
				label: T()("documents.revisions.retention.protected.title"),
				description: T()(
					"documents.revisions.retention.protected.description",
					{
						versions: referencedBy.join(", "),
					},
				),
			};
		}

		if (retentionDays === false) {
			return {
				state: "retained",
				label: T()("documents.revisions.retention.indefinite.title"),
				description: T()(
					"documents.revisions.retention.indefinite.description",
				),
			};
		}

		if (retentionDays === undefined || !item.createdAt) {
			return {
				state: "unknown",
				label: T()("documents.revisions.retention.unknown.title"),
				description: T()("documents.revisions.retention.unknown.description"),
			};
		}

		const expiresAt = new Date(item.createdAt);
		expiresAt.setDate(expiresAt.getDate() + retentionDays);

		const millisecondsRemaining = expiresAt.getTime() - Date.now();
		const daysRemaining = Math.ceil(
			millisecondsRemaining / (1000 * 60 * 60 * 24),
		);

		if (daysRemaining <= 0) {
			return {
				state: "expired",
				label: T()("documents.revisions.retention.cleanup.eligible.title"),
				description: T()(
					"documents.revisions.retention.cleanup.eligible.description",
				),
				expiresAt: expiresAt.toISOString(),
				daysRemaining,
			};
		}

		if (daysRemaining <= 7) {
			return {
				state: "expiring",
				label: T()("documents.revisions.retention.expiring.title"),
				description: T()("documents.revisions.retention.expiring.description", {
					count: daysRemaining,
				}),
				expiresAt: expiresAt.toISOString(),
				daysRemaining,
			};
		}

		return {
			state: "retained",
			label: T()("documents.revisions.retention.retained.title"),
			description: T()("documents.revisions.retention.retained.description", {
				count: daysRemaining,
			}),
			expiresAt: expiresAt.toISOString(),
			daysRemaining,
		};
	});
	const restorePermission = createMemo(
		() => collection()?.permissions.restoreRevisions,
	);
	const canRestoreSelectedItem = createMemo(() => {
		const permission = collection()?.permissions.restoreRevisions;
		const item = selectedItem();
		if (!permission || !item) return false;
		if (item.type !== "revision") return false;
		if (document()?.isDeleted) return false;
		//* restoring saves latest or proposes it, so it's for people who can do either
		return (
			latestAccess() !== null && userStore.get.hasPermission([permission]).all
		);
	});
	const restoreRevision = api.documents.useRestoreRevision({
		getCollectionName: collectionSingularName,
		onSuccess: () => {
			setRestoreRevisionOpen(false);
			setSelectedItem(null);
			void documentQuery.refetch();
			void revisionsQuery.refetch();
		},
	});

	const retryLoad = () => {
		for (const query of [collectionQuery, revisionsQuery, documentQuery]) {
			if (query.isError) void query.refetch();
		}
	};
	const isItemSelected = (item: TimelineItem): boolean => {
		const selected = selectedItem();
		if (!selected) return false;
		return selected.id === item.id && selected.type === item.type;
	};

	// ------------------------------------------
	// Effects
	createEffect(
		() => {
			const data = timelineData();
			if (data.length > 0 && data[0].items.length > 0 && !selectedItem()) {
				return data[0].items[0];
			}
		},
		(first) => {
			if (first) setSelectedItem(first);
		},
	);

	// ------------------------------------------
	// Handlers
	const loadMore = () => {
		if (!revisionsQuery.hasNextPage || revisionsQuery.isFetchingNextPage) {
			return;
		}
		void revisionsQuery.fetchNextPage();
	};
	const handleSelectItem = (item: TimelineItem) => {
		setSelectedItem(item);
		setRevisionName("");
	};
	const handleRestoreRevision = () => {
		if (!canRestoreSelectedItem()) return;
		setRestoreRevisionOpen(true);
	};
	/** Restores the revision to latest, or opens the update request proposing it. */
	const confirmRestoreRevision = async (
		versionId: number,
		request?: { title: string },
	) => {
		const id = documentId();
		if (!id) return;

		const restored = await restoreRevision.action.mutate({
			collectionKey: collectionKey(),
			id,
			versionId,
			body: request ? { request } : undefined,
		});
		navigate(
			restored.data.requestId !== null
				? getRequestRoute({
						requestId: restored.data.requestId,
						content: { collectionKey: collectionKey(), documentId: id },
					})
				: getDocumentRoute("edit", {
						collectionKey: collectionKey(),
						documentId: id,
						version: "latest",
					}),
		);
	};
	const cancelRestoreRevision = () => {
		setRestoreRevisionOpen(false);
		restoreRevision.reset();
	};

	// ------------------------------------------
	// Return
	return {
		collectionQuery,
		revisionsQuery,
		selectedVersionDocumentQuery,
		requestsQuery,
		collection,
		document,
		documentQuery,
		collectionAccessError,
		documentAccessError,
		selectedVersionDocument: () => selectedVersionDocumentQuery.data?.data,
		collectionKey,
		documentId,
		isLoading,
		isSuccess,
		isLoadingError,
		isRetrying: () =>
			collectionQuery.isFetching ||
			revisionsQuery.isFetching ||
			documentQuery.isFetching,
		retryLoad,
		isEmpty,
		collectionName,
		collectionSingularName,
		revisions,
		groupedRevisions,
		hasMore: () => revisionsQuery.hasNextPage,
		isLoadingMore: () => revisionsQuery.isFetchingNextPage,
		loadMore,
		revisionName,
		selectedItem,
		selectedCreatedByUser,
		selectedCreatedByAgent,
		selectedRetention,
		canRestoreSelectedItem,
		restorePermission,
		handleSelectItem,
		handleRestoreRevision,
		confirmRestoreRevision,
		latestAccess,
		cancelRestoreRevision,
		restoreRevisionOpen,
		setRestoreRevisionOpen,
		restoreRevision,
		isItemSelected,
		timelineData,
		setRevisionName,
	};
}

export type UseDocumentHistoryState = ReturnType<
	typeof useDocumentHistoryState
>;

export type {
	RetentionInfo,
	TimelineCardType,
	TimelineGroup,
	TimelineItem,
} from "./types";
