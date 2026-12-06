import { useNavigate, useParams } from "@solidjs/router";
import { useQueryClient } from "@tanstack/solid-query";
import type {
	Collection,
	InternalCollectionDocument,
	PreviewMode,
	Refs,
	ResponseBody,
} from "@types";
import {
	TbOutlineCalendar,
	TbOutlineCloudUpload,
	TbOutlineProgress,
	TbOutlinePuzzle,
	TbOutlineUser,
	TbOutlineUserCheck,
} from "solid-icons/tb";
import {
	type Accessor,
	type Component,
	createEffect,
	createMemo,
	createSignal,
	For,
} from "solid-js";
import { documentListSlots } from "virtual:lucid-admin";
import Button from "@/components/Button/Button";
import DeleteDocumentModal from "@/components/DeleteDocumentModal/DeleteDocumentModal";
import DeleteDocumentPermanentlyModal from "@/components/DeleteDocumentPermanentlyModal/DeleteDocumentPermanentlyModal";
import DocumentTableRow from "@/components/DocumentTableRow/DocumentTableRow";
import DuplicateDocumentModal from "@/components/DuplicateDocumentModal/DuplicateDocumentModal";
import EmptyState from "@/components/EmptyState/EmptyState";
import ExportModal from "@/components/ExportModal/ExportModal";
import Pagination from "@/components/Pagination/Pagination";
import QueryBoundary from "@/components/QueryBoundary/QueryBoundary";
import RestoreDocumentModal from "@/components/RestoreDocumentModal/RestoreDocumentModal";
import Table, { type TableSelectActionItem } from "@/components/Table/Table";
import TranslateModal from "@/components/TranslateModal/TranslateModal";
import { Permissions } from "@/constants/permissions";
import { matchSlots } from "@/extensions/match-slots";
import { useAgentSession } from "@/hooks/useAgentSession/useAgentSession";
import type { QueryStateResponse } from "@/hooks/useQueryState/useQueryState";
import useRowTarget from "@/hooks/useRowTarget/useRowTarget";
import useScopedListState from "@/hooks/useScopedListState/useScopedListState";
import { useTableSelection } from "@/hooks/useTableSelection/useTableSelection";
import api from "@/services/api";
import { queryKeys } from "@/services/query-keys";
import contentLocaleStore from "@/store/contentLocaleStore/contentLocaleStore";
import siteStore from "@/store/siteStore/siteStore";
import userStore from "@/store/userStore/userStore";
import T from "@/translations";
import type { CollectionLeafFieldConfig } from "@/types/collection-config";
import type { AgentReferenceItem } from "@/utils/agent-references";
import {
	createAiFeatureAccessState,
	spawnAiFeatureAccessToast,
} from "@/utils/ai-feature-access";
import {
	documentListingRefIncludes,
	getDocumentPreviewLabel,
	tableHeadColumns,
} from "@/utils/document-table-helpers";
import helpers from "@/utils/helpers";
import { getDocumentCreateActions, getLatestAccess } from "@/utils/requests";
import { getDocumentRoute, getRequestRoute } from "@/utils/route-helpers";
import spawnToast from "@/utils/spawn-toast";
import { useDocumentOrderSave } from "./hooks/useDocumentOrderSave";

export const DocumentsList: Component<{
	state: {
		collection?: Collection;
		relationCollections?: Accessor<Collection[]>;
		isLoading: boolean;
		listing: Accessor<CollectionLeafFieldConfig[]>;
		collectionIsSuccess: Accessor<boolean>;
		searchParams: QueryStateResponse;
		showingDeleted: Accessor<boolean>;
		/** Whether the pending filter lists requested documents, which only exist as their create request's proposal. */
		showingRequests: Accessor<boolean>;
		orderMode: Accessor<boolean>;
	};
}> = (props) => {
	// ----------------------------------
	// State & Hooks
	const navigate = useNavigate();
	const params = useParams<{ collectionKey: string }>();
	const queryClient = useQueryClient();
	const selection = useTableSelection<InternalCollectionDocument>();
	const session = useAgentSession();
	const [exporting, setExporting] = createSignal<{
		ids: number[];
		selection: boolean;
	}>({ ids: [], selection: false });
	const [exportOpen, setExportOpen] = createSignal(false);
	const [translating, setTranslating] = createSignal<number[]>([]);
	const [translateOpen, setTranslateOpen] = createSignal(false);
	const rowTarget = useRowTarget({
		triggers: {
			duplicate: false,
			delete: false,
			promote: false,
			publish: false,
			restore: false,
			deletePermanently: false,
		},
	});

	// ----------------------------------
	// Functions
	const openExport = (ids: number[], selection = false) => {
		setExporting({ ids, selection });
		setExportOpen(true);
	};
	const documentCreateEntry = () => {
		navigate(
			getDocumentRoute("create", {
				collectionKey: collectionKey(),
			}),
		);
	};

	// ----------------------------------
	// Memos
	const collectionKey = createMemo(() => params.collectionKey);
	const contentLocale = createMemo(
		() => contentLocaleStore.get.contentLocale ?? "",
	);
	const customColumns = createMemo(() =>
		matchSlots(
			documentListSlots.filter((entry) => entry.slot === "documentList.column"),
			{ collection: collectionKey() },
		),
	);
	const getCustomHeadColumns = createMemo(() =>
		customColumns().map((entry) => ({
			key: `extension:${entry.key}`,
			label: helpers.getLocaleValue({
				value: entry.column.label,
				fallback: entry.key,
			}),
			icon: <TbOutlinePuzzle />,
			sortable: false,
		})),
	);
	const getTableHeadColumns = createMemo(() =>
		tableHeadColumns(props.state.listing()),
	);
	const getListingRefIncludes = createMemo(() =>
		documentListingRefIncludes(props.state.listing()),
	);
	const relationCollectionsByKey = createMemo(
		() =>
			new Map(
				(props.state.relationCollections?.() ?? []).map((collection) => [
					collection.key,
					collection,
				]),
			),
	);
	const workflowHeadColumn = createMemo(() =>
		props.state.collection?.publishing.workflow
			? [
					{
						label: T()("documents.workflow.stage"),
						key: "workflowStage",
						icon: <TbOutlineProgress />,
					},
					{
						label: T()("documents.workflow.assigned.to"),
						key: "workflowAssignee",
						icon: <TbOutlineUserCheck />,
						minWidth: 200,
					},
				]
			: [],
	);
	const environmentHeadColumns = createMemo(() =>
		(props.state.collection?.publishing.environments ?? []).map(
			(environment) => ({
				label:
					helpers.getLocaleValue({
						value: environment.label,
						fallback: environment.key,
					}) || environment.key,
				key: `envStatus.${environment.key}`,
				icon: <TbOutlineCloudUpload />,
				minWidth: 140,
				sortable: false,
			}),
		),
	);
	const documentQueryEnabled = createMemo(
		() =>
			props.state.searchParams.ready() === true &&
			props.state.collectionIsSuccess() === true,
	);
	const collectionPermissions = createMemo(
		() => props.state.collection?.permissions,
	);
	const canAddToChat = createMemo(
		() =>
			session.panel.available() &&
			session.attachAgent()?.features.documents.attach === true &&
			!props.state.showingDeleted(),
	);
	const canRestoreDocuments = createMemo(() => {
		const permission = collectionPermissions()?.update;
		if (!permission) return false;

		return userStore.get.hasPermission([permission]).some;
	});
	const canDeleteDocuments = createMemo(() => {
		const permission = collectionPermissions()?.delete;
		if (!permission) return false;

		return userStore.get.hasPermission([permission]).some;
	});
	const canDeleteOrRequest = createMemo(() => {
		const permissions = collectionPermissions();
		if (!permissions) return false;

		return userStore.get.hasPermission([
			permissions.delete,
			permissions.deleteRequest,
		]).some;
	});
	const canUpdateDocuments = createMemo(() => {
		const permission = collectionPermissions()?.update;
		if (!permission) return false;

		return userStore.get.hasPermission([permission]).some;
	});
	//* the editor offers requesting as well, so the button opens the default
	const createAction = createMemo(() =>
		props.state.collection?.locked === true
			? undefined
			: getDocumentCreateActions(props.state.collection)[0],
	);
	//* everyone who can read opens the builder, which locks for people who can't change latest
	const canChangeLatest = createMemo(
		() => getLatestAccess(props.state.collection) !== null,
	);
	//* copies are created straight away or requested, as new documents are
	const canDuplicateDocuments = createMemo(() => createAction() !== undefined);
	const canExportDocuments = createMemo(
		() =>
			props.state.collection?.transfer.export === true &&
			!props.state.showingDeleted() &&
			!props.state.showingRequests(),
	);
	//* translations start from latest content, so bin and request views leave it out, and they go into update requests, which people who propose changes open too
	const canTranslateDocuments = createMemo(() => {
		const localization = props.state.collection?.localized;
		const permissions = collectionPermissions();
		return (
			!!localization &&
			localization.locales.length > 1 &&
			!props.state.showingDeleted() &&
			!props.state.showingRequests() &&
			siteStore.get.isAiFeatureEnabled("contentTranslation") &&
			permissions !== undefined &&
			canChangeLatest() &&
			userStore.get.hasPermission([Permissions.AiTranslate, permissions.read])
				.all
		);
	});
	//* offered without a Lucid connection too, explaining why it can't run when chosen
	const translateAccess = createAiFeatureAccessState({
		hasPermission: canTranslateDocuments,
		connection: () => siteStore.get.connection ?? undefined,
	});
	const selectActions = createMemo(() => {
		const actions: TableSelectActionItem<InternalCollectionDocument>[] = [];
		if (canTranslateDocuments()) {
			actions.push({
				label: T()("translations.action"),
				icon: "language",
				keepSelection: true,
				onClick: async (rows) => {
					if (spawnAiFeatureAccessToast(translateAccess())) return;
					setTranslating(rows.map((row) => row.id));
					setTranslateOpen(true);
				},
			});
		}
		if (canExportDocuments()) {
			actions.push({
				label: T()("common.export"),
				icon: "export",
				keepSelection: true,
				onClick: async (rows) => {
					openExport(
						rows.map((row) => row.id),
						true,
					);
				},
			});
		}
		if (canAddToChat()) {
			actions.push({
				label: T()("agent.attach"),
				icon: "chat",
				onClick: (rows) => addSelectedToChat(rows),
			});
		}
		return actions;
	});
	//* reorder only after order mode pins the list to manual order
	const rowsAreReorderable = createMemo(
		() =>
			props.state.orderMode() &&
			props.state.collection?.orderable === true &&
			props.state.showingDeleted() === false &&
			props.state.searchParams.sorts().get("order") === "asc" &&
			canUpdateDocuments(),
	);
	const collectionName = createMemo(() =>
		helpers.getLocaleValue({
			value: props.state.collection?.details.labels.plural,
		}),
	);
	const collectionSingularName = createMemo(
		() =>
			helpers.getLocaleValue({
				value: props.state.collection?.details.labels.singular,
			}) || T()("common.collection"),
	);
	const actionCollectionSingularName = createMemo(() =>
		helpers.getLocaleValue({
			value: props.state.collection?.details.labels.singular,
		}),
	);
	const getActionLabel = (action: string) => {
		const collectionSingle = actionCollectionSingularName();
		if (!collectionSingle) return action;

		return T()("actions.with.collection", { action, collectionSingle });
	};
	const isDeletedFilter = createMemo(() =>
		props.state.showingDeleted() ? 1 : 0,
	);
	const noEntriesCopy = createMemo(() => {
		if (props.state.showingRequests()) {
			return {
				title: T()("empty.states.documents.requests.title", {
					collectionMultiple: collectionName(),
				}),
				description: T()("empty.states.documents.requests.description"),
			};
		}
		if (props.state.showingDeleted()) {
			return {
				title: T()("empty.states.documents.deleted.title", {
					collectionMultiple: collectionName(),
				}),
				description: T()("empty.states.documents.deleted.description"),
			};
		}
		return {
			title: T()("empty.states.documents.title", {
				collectionMultiple: collectionName(),
			}),
			description: T()("empty.states.documents.description", {
				collectionMultiple: collectionName().toLowerCase(),
				collectionSingle: collectionSingularName().toLowerCase(),
			}),
			button:
				createAction() === "request"
					? T()("documents.request.create", { name: collectionSingularName() })
					: T()("actions.create.document", {
							collectionSingle: collectionSingularName(),
						}),
		};
	});
	const createEntryCallback = createMemo(() => {
		if (
			props.state.showingDeleted() ||
			props.state.showingRequests() ||
			createAction() === undefined
		) {
			return undefined;
		}
		return documentCreateEntry;
	});

	// ----------------------------------
	// Queries
	const documents = api.documents.useGetMultiple({
		queryParams: {
			queryString: props.state.searchParams.queryString,
			location: {
				collectionKey: collectionKey,
				versionType: "latest",
			},
			filters: {
				isDeleted: isDeletedFilter,
			},
			include: {
				"refs.media": () => getListingRefIncludes()["refs.media"],
				"refs.documents": () => getListingRefIncludes()["refs.documents"],
				"refs.users": () => getListingRefIncludes()["refs.users"],
				"refs.agents": () => getListingRefIncludes()["refs.agents"],
			},
		},
		enabled: () => documentQueryEnabled(),
	});
	const documentsList = useScopedListState(documents, collectionKey);

	// ----------------------------------
	// Mutations
	const deleteMultiple = api.documents.useDeleteMultiple({
		getCollectionName: collectionSingularName,
	});
	const deleteMultiplePermanently = api.documents.useDeleteMultiplePermanently({
		getCollectionName: collectionSingularName,
	});
	const restoreDocuments = api.documents.useRestore();
	const updateDocumentOrder = api.documents.useUpdateOrder({
		silent: true,
		invalidates: [],
		onError: () => {
			//* restore server order after failed reorder
			queryClient.invalidateQueries({
				queryKey: queryKeys.documents.all(),
			});
			spawnToast({
				title: T()("documents.order.reorder.failed.title"),
				message: T()("documents.order.reorder.failed.message"),
				status: "error",
			});
		},
	});
	const createPreview = api.documents.useCreatePreview();

	const documentOrderSave = useDocumentOrderSave({
		save: (update) => updateDocumentOrder.action.mutate(update),
		onSaved: () =>
			queryClient.invalidateQueries({
				queryKey: queryKeys.documents.all(),
			}),
	});

	// ----------------------------------
	// Functions
	const addSelectedToChat = async (rows: InternalCollectionDocument[]) =>
		session.attach(
			rows.map((row): AgentReferenceItem => ({
				type: "document",
				collectionKey: collectionKey(),
				documentId: row.id,
				label: getDocumentPreviewLabel({
					collection: props.state.collection,
					document: row,
					contentLocale: contentLocale(),
				}),
			})),
		);
	const reorderRows = (dragIndex: number, targetIndex: number) => {
		const rows = documents.data?.data ?? [];
		const dragged = rows[dragIndex];
		if (!dragged) return;

		//* use visible neighbors as order bounds
		const reordered = [...rows];
		reordered.splice(dragIndex, 1);
		reordered.splice(targetIndex, 0, dragged);
		const previousDocumentId = reordered[targetIndex - 1]?.id ?? null;
		const nextDocumentId = reordered[targetIndex + 1]?.id ?? null;

		//* keep rows in place while the reorder mutation runs
		const visibleIds = rows.map((row) => row.id).join(",");
		queryClient.setQueriesData<
			ResponseBody<InternalCollectionDocument[], Refs>
		>({ queryKey: queryKeys.documents.all() }, (old) => {
			if (!old?.data) return old;
			if (old.data.map((row) => row.id).join(",") !== visibleIds) return old;
			return {
				...old,
				data: reordered,
			};
		});

		documentOrderSave.queue({
			collectionKey: collectionKey(),
			id: dragged.id,
			body: {
				previousDocumentId,
				nextDocumentId,
			},
		});
	};
	const copyPreviewUrl = async (documentId: number, mode: PreviewMode) => {
		try {
			const response = await createPreview.action.mutate({
				collectionKey: collectionKey(),
				documentId,
				versionType: "latest",
				mode,
				locale: contentLocale() || undefined,
			});
			if (!response.data.url) {
				spawnToast({
					title: T()("preview.unavailable.title"),
					message: T()("preview.unavailable.message"),
					status: "warning",
				});
				return;
			}
			await navigator.clipboard.writeText(response.data.url);
			spawnToast({
				title: T()("toasts.common.copy.to.clipboard.title"),
				status: "success",
			});
		} catch {
			return;
		}
	};

	// ----------------------------------------
	// Effects
	//* the selection survives paging and filters, but deleted rows take different actions
	createEffect(
		() => {
			collectionKey();
			props.state.showingDeleted();
		},
		() => {
			selection.clear();
		},
		{ defer: true },
	);

	// ----------------------------------------
	// Render
	return (
		<>
			<QueryBoundary
				error={documents.isLoadingError}
				empty={documents.data?.data.length === 0}
				queryState={props.state.searchParams}
				emptyFallback={
					<EmptyState
						title={noEntriesCopy()?.title}
						description={noEntriesCopy()?.description}
						actions={
							createEntryCallback() ? (
								<Button size="sm" onClick={createEntryCallback()}>
									{noEntriesCopy()?.button ?? T()("actions.create.entry")}
								</Button>
							) : undefined
						}
					/>
				}
				class="flex-1 h-full"
			>
				<Table.Root
					id={`documents.list.${props.state.collection?.key}`}
					rowCount={documents.data?.data.length || 0}
					data={documents.data?.data}
					selection={selection}
					queryState={props.state.searchParams}
					columns={[
						...getTableHeadColumns(),
						...getCustomHeadColumns(),
						...environmentHeadColumns(),
						...workflowHeadColumn(),
						{
							label: T()("common.created.by"),
							key: "createdBy",
							icon: <TbOutlineUser />,
							minWidth: 180,
						},
						{
							label: T()("common.updated.by"),
							key: "updatedBy",
							icon: <TbOutlineUser />,
							minWidth: 180,
						},
						{
							label: T()("common.updated.at"),
							key: "updatedAt",
							icon: <TbOutlineCalendar />,
							//* lock sorting while editing manual order
							sortable: !props.state.orderMode(),
						},
					]}
					loading={documentsList.loading() || props.state.isLoading}
					stale={documentsList.stale()}
					//* bulk selection is off while reordering, and requests are managed from their request
					selectable={
						!props.state.orderMode() && !props.state.showingRequests()
					}
					selectActions={selectActions()}
					allowRestore={props.state.showingDeleted() && canRestoreDocuments()}
					allowDelete={
						!props.state.showingDeleted() &&
						canDeleteDocuments() &&
						props.state.collection?.publishing.review?.delete !== true
					}
					allowDeletePermanently={
						props.state.showingDeleted() && canDeleteDocuments()
					}
					reorderable={rowsAreReorderable()}
					onReorder={reorderRows}
					onDeleteRows={async (rows) => {
						await deleteMultiple.action.mutate({
							collectionKey: collectionKey(),
							body: {
								ids: rows.map((row) => row.id),
							},
						});
					}}
					onRestoreRows={async (rows) => {
						await restoreDocuments.action.mutate({
							collectionKey: collectionKey(),
							body: {
								ids: rows.map((row) => row.id),
							},
						});
					}}
					onDeletePermanentlyRows={async (rows) => {
						await deleteMultiplePermanently.action.mutate({
							collectionKey: collectionKey(),
							body: {
								ids: rows.map((row) => row.id),
							},
						});
					}}
				>
					<For keyed={false} each={documents.data?.data || []}>
						{(doc, i) => (
							<DocumentTableRow
								extensions
								index={i}
								document={doc()}
								refs={documents.data?.refs}
								fieldInclude={props.state.listing()}
								collection={props.state.collection as Collection}
								showEnvironmentStatus={environmentHeadColumns().length > 0}
								collectionsByKey={relationCollectionsByKey()}
								contentLocale={contentLocale()}
								reorderable={rowsAreReorderable()}
								actions={[
									{
										label: T()("preview.copy.group"),
										type: "group",
										icon: "link",
										excludeFromRowClick: true,
										permission: collectionPermissions()?.read
											? userStore.get.hasPermission([
													collectionPermissions()?.read,
												]).some
											: false,
										show:
											!props.state.showingDeleted() &&
											!props.state.showingRequests() &&
											props.state.collection?.preview?.mode === "site",
										actions: [
											{
												label: T()("preview.copy.scoped"),
												type: "button",
												icon: "lock",
												onClick: () => void copyPreviewUrl(doc().id, "scoped"),
												loading: createPreview.action.isPending,
												permission: collectionPermissions()?.read
													? userStore.get.hasPermission([
															collectionPermissions()?.read,
														]).some
													: false,
												sortOrder: 0,
											},
											{
												label: T()("preview.copy.navigable"),
												type: "button",
												icon: "share",
												onClick: () =>
													void copyPreviewUrl(doc().id, "navigable"),
												loading: createPreview.action.isPending,
												permission: collectionPermissions()?.read
													? userStore.get.hasPermission([
															collectionPermissions()?.read,
														]).some
													: false,
												sortOrder: 10,
											},
										],
										sortOrder: 20,
									},
									{
										label: getActionLabel(
											canChangeLatest()
												? T()("common.edit")
												: T()("common.view"),
										),
										type: "link",
										icon: canChangeLatest() ? "pen" : "eye",
										href: getDocumentRoute("edit", {
											collectionKey: props.state.collection?.key as string,
											documentId: doc().id,
										}),
										permission: collectionPermissions()?.read
											? userStore.get.hasPermission([
													collectionPermissions()?.read,
												]).some
											: false,
										show:
											!props.state.showingDeleted() &&
											!props.state.showingRequests(),
										sortOrder: 0,
									},
									{
										label: T()("documents.request.open"),
										type: "link",
										icon: "eye",
										href: (() => {
											const requestId = doc().createRequestId;
											return requestId === null
												? undefined
												: getRequestRoute({
														requestId,
														content: {
															collectionKey: collectionKey(),
															documentId: doc().id,
														},
													});
										})(),
										permission: true,
										show: props.state.showingRequests(),
										sortOrder: 0,
									},
									{
										label: getActionLabel(T()("common.preview")),
										type: "link",
										icon: "eye",
										href: getDocumentRoute("edit", {
											collectionKey: props.state.collection?.key as string,
											documentId: doc().id,
										}),
										permission: collectionPermissions()?.read
											? userStore.get.hasPermission([
													collectionPermissions()?.read,
												]).some
											: false,
										show: props.state.showingDeleted() !== false,
										sortOrder: 10,
									},
									{
										label: getActionLabel(T()("common.duplicate")),
										type: "button",
										icon: "copy",
										onClick: () => {
											rowTarget.setTargetId(doc().id);
											rowTarget.setTrigger("duplicate", true);
										},
										permission: canDuplicateDocuments(),
										show:
											!props.state.showingDeleted() &&
											!props.state.showingRequests() &&
											props.state.collection?.locked !== true &&
											props.state.collection?.mode === "multiple",
										excludeFromRowClick: true,
										sortOrder: 30,
									},
									{
										label: getActionLabel(T()("common.export")),
										type: "button",
										icon: "export",
										onClick: () => openExport([doc().id]),
										permission: true,
										show: canExportDocuments(),
										excludeFromRowClick: true,
										sortOrder: 40,
									},
									{
										label: getActionLabel(T()("common.restore")),
										type: "button",
										icon: "restore",
										onClick: () => {
											rowTarget.setTargetId(doc().id);
											rowTarget.setTrigger("restore", true);
										},
										permission: collectionPermissions()?.update
											? userStore.get.hasPermission([
													collectionPermissions()?.update,
												]).all
											: false,
										show: props.state.showingDeleted() !== false,
										variant: "primary",
										excludeFromRowClick: true,
										sortOrder: 50,
									},
									{
										label: getActionLabel(T()("common.delete")),
										type: "button",
										icon: "trash",
										onClick: () => {
											rowTarget.setTargetId(doc().id);
											rowTarget.setTrigger("delete", true);
										},
										permission: canDeleteOrRequest(),
										excludeFromRowClick: true,
										show:
											!props.state.showingDeleted() &&
											!props.state.showingRequests(),
										variant: "danger",
										sortOrder: 70,
									},
									{
										label: getActionLabel(T()("actions.delete.permanently")),
										type: "button",
										icon: "trash",
										onClick: () => {
											rowTarget.setTargetId(doc().id);
											rowTarget.setTrigger("deletePermanently", true);
										},
										permission: collectionPermissions()?.delete
											? userStore.get.hasPermission([
													collectionPermissions()?.delete,
												]).all
											: false,
										show: props.state.showingDeleted?.() !== false,
										variant: "danger",
										excludeFromRowClick: true,
										sortOrder: 80,
									},
								]}
							/>
						)}
					</For>
				</Table.Root>
				<DeleteDocumentModal
					id={rowTarget.getTargetId}
					state={{
						open: rowTarget.getTriggers().delete,
						setOpen: (state: boolean) => {
							rowTarget.setTrigger("delete", state);
						},
					}}
					collection={props.state.collection as Collection}
				/>
				<DuplicateDocumentModal
					id={rowTarget.getTargetId}
					state={{
						open: rowTarget.getTriggers().duplicate,
						setOpen: (state: boolean) => {
							rowTarget.setTrigger("duplicate", state);
						},
					}}
					collection={props.state.collection as Collection}
				/>
				<TranslateModal
					open={translateOpen()}
					onOpenChange={setTranslateOpen}
					collection={props.state.collection}
					documentIds={translating()}
					onSuccess={() => selection.clear()}
				/>
				<ExportModal
					open={exportOpen()}
					onOpenChange={setExportOpen}
					select={
						exporting().ids.length > 0
							? {
									documents: [
										{ collectionKey: collectionKey(), ids: exporting().ids },
									],
								}
							: undefined
					}
					title={
						exporting().ids.length > 1
							? T()("transfer.export.title.multiple", {
									count: exporting().ids.length,
									name: collectionName(),
								})
							: T()("transfer.export.title.single", {
									name: collectionSingularName(),
								})
					}
					fileName={
						exporting().ids.length > 1
							? collectionName()
							: `${collectionSingularName()}-${exporting().ids[0] ?? ""}`
					}
					onSuccess={() => {
						if (exporting().selection) selection.clear();
					}}
				/>
				<RestoreDocumentModal
					id={rowTarget.getTargetId}
					collection={props.state.collection}
					state={{
						open: rowTarget.getTriggers().restore,
						setOpen: (state: boolean) => {
							rowTarget.setTrigger("restore", state);
						},
					}}
				/>
				<DeleteDocumentPermanentlyModal
					id={rowTarget.getTargetId}
					collection={props.state.collection as Collection}
					state={{
						open: rowTarget.getTriggers().deletePermanently,
						setOpen: (state: boolean) => {
							rowTarget.setTrigger("deletePermanently", state);
						},
					}}
				/>
			</QueryBoundary>
			<Pagination
				queryState={props.state.searchParams}
				pagination={documents.data?.pagination}
				loading={documentsList.loading()}
				padding="md"
			/>
		</>
	);
};
