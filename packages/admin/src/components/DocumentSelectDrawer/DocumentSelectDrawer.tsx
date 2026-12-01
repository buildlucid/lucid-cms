import type { JSX } from "@solidjs/web";
import type {
	Collection,
	DocumentRef,
	InternalCollectionDocument,
	RelationFieldValue,
} from "@types";
import {
	TbOutlineCalendar,
	TbOutlineLock,
	TbOutlineProgress,
	TbOutlineUser,
	TbOutlineUserCheck,
} from "solid-icons/tb";
import {
	type Component,
	createEffect,
	createMemo,
	createSignal,
	For,
	Show,
	untrack,
} from "solid-js";
import Button from "@/components/Button/Button";
import DocumentSelectSingle from "@/components/DocumentSelectSingle/DocumentSelectSingle";
import DocumentTableRow from "@/components/DocumentTableRow/DocumentTableRow";
import Drawer from "@/components/Drawer/Drawer";
import EmptyState from "@/components/EmptyState/EmptyState";
import ErrorState from "@/components/ErrorState/ErrorState";
import FilterPanel from "@/components/FilterPanel/FilterPanel";
import FilterToggle from "@/components/FilterToggle/FilterToggle";
import Pagination from "@/components/Pagination/Pagination";
import PerPageSelect from "@/components/PerPageSelect/PerPageSelect";
import QueryBoundary from "@/components/QueryBoundary/QueryBoundary";
import QuerySort from "@/components/QuerySort/QuerySort";
import Select from "@/components/Select/Select";
import Table from "@/components/Table/Table";
import { getCollectionPermission } from "@/constants/permissions";
import { usePageBuilderState } from "@/hooks/usePageBuilderState/usePageBuilderState";
import useQueryState, {
	numberFilter,
	pagination,
	sort,
} from "@/hooks/useQueryState/useQueryState";
import useScopedListState from "@/hooks/useScopedListState/useScopedListState";
import api from "@/services/api";
import contentLocaleStore from "@/store/contentLocaleStore/contentLocaleStore";
import userStore from "@/store/userStore/userStore";
import T from "@/translations";
import {
	buildDocumentFilterSchema,
	documentFilterPanelFields,
} from "@/utils/document-filter-fields";
import {
	collectionFieldIncludes,
	collectionFieldSorts,
	documentListingRefIncludes,
	tableHeadColumns,
} from "@/utils/document-table-helpers";
import helpers from "@/utils/helpers";
import { documentResponseToRef } from "@/utils/relation-field-helpers";

interface DocumentSelectPanelProps {
	state: {
		open: boolean;
		setOpen: (state: boolean) => void;
		collectionKeys: string[] | undefined;
		multiple?: boolean;
		selected?: RelationFieldValue[];
		selectedRefs?: DocumentRef[];
		excludeDocument?: RelationFieldValue;
		/** Documents that are listed but can't be picked, eg. already added. */
		disabledDocuments?: RelationFieldValue[];
		zIndex?: number;
	};
	callbacks: {
		onSelect: (selection: {
			value: RelationFieldValue[];
			refs: DocumentRef[];
			/** The picked documents as listed, for callers that need more than a ref. */
			documents: InternalCollectionDocument[];
		}) => void;
	};
}

const DocumentSelectDrawer: Component<DocumentSelectPanelProps> = (props) => {
	// ----------------------------------------
	// Render
	return (
		<Drawer.Root
			open={props.state.open}
			onOpenChange={props.state.setOpen}
			side="bottom"
			zIndex={props.state.zIndex}
		>
			<Drawer.Header>
				<Drawer.Title>{T()("documents.select.title")}</Drawer.Title>
				<Drawer.Description>
					{T()("documents.select.description")}
				</Drawer.Description>
			</Drawer.Header>
			<Drawer.Body>
				<DocumentSelectContent
					collectionKeys={props.state.collectionKeys}
					multiple={props.state.multiple}
					selected={props.state.selected}
					selectedRefs={props.state.selectedRefs}
					excludeDocument={props.state.excludeDocument}
					disabledDocuments={props.state.disabledDocuments}
					onClose={() => props.state.setOpen(false)}
					onSelect={(selection) => {
						props.callbacks.onSelect(selection);
						props.state.setOpen(false);
					}}
				/>
			</Drawer.Body>
		</Drawer.Root>
	);
};

interface DocumentSelectContentProps {
	collectionKeys: string[] | undefined;
	multiple?: boolean;
	selected?: RelationFieldValue[];
	selectedRefs?: DocumentRef[];
	excludeDocument?: RelationFieldValue;
	disabledDocuments?: RelationFieldValue[];
	topbarSlot?: JSX.Element;
	onClose: () => void;
	onSelect: (selection: {
		value: RelationFieldValue[];
		refs: DocumentRef[];
		documents: InternalCollectionDocument[];
	}) => void;
}

export const DocumentSelectContent: Component<DocumentSelectContentProps> = (
	props,
) => {
	// ----------------------------------------
	// State & Hooks
	//* follows the refs passed in, and the user's picks until they change
	const [selectedDocuments, setSelectedDocuments] = createSignal<DocumentRef[]>(
		() => props.selectedRefs ?? [],
	);
	//* the listed records behind the selected refs, keyed by collection and ID
	const [selectedRecords, setSelectedRecords] = createSignal<
		Map<string, InternalCollectionDocument>
	>(new Map());
	const [activeCollectionKey, setActiveCollectionKey] = createSignal<string>();
	const [filterSectionOpen, setFilterPanelOpen] = createSignal(false);
	const pageBuilderState = usePageBuilderState();
	//* collection key the filter schema was last built for - documents only
	//* query once this matches, so stale filters never hit a new collection
	const [filterSchemaContextKey, setFilterSchemaContextKey] =
		createSignal<string>();
	let previousActiveCollectionKey: string | undefined;

	const searchParams = useQueryState({
		mode: "memory",
		schema: {
			filters: {},
			sorts: {
				updatedAt: sort({ defaultValue: "desc" }),
				createdAt: sort(),
			},
			pagination: pagination({ defaultPerPage: 20 }),
		},
		singleSort: true,
	});

	// ----------------------------------------
	// Memos
	const allowedCollectionKeys = createMemo(() => props.collectionKeys ?? []);
	const collectionKey = createMemo(() => activeCollectionKey());
	const canReadCollection = (key: string) =>
		userStore.get.hasPermission([getCollectionPermission(key, "read")]).all;
	//* collections the user can't read stay selectable so the drawer can say why they're empty
	const activeReadable = createMemo(() => {
		const key = collectionKey();
		return key !== undefined && canReadCollection(key);
	});
	const excludedDocumentId = createMemo(() => {
		const excludeDocument = props.excludeDocument;
		if (
			excludeDocument === undefined ||
			excludeDocument.collectionKey !== collectionKey()
		) {
			return undefined;
		}
		return excludeDocument.id;
	});
	const filterSchemaContext = createMemo(
		() => `${collectionKey() ?? ""}:${excludedDocumentId() ?? ""}`,
	);
	const isMultiple = createMemo(() => props.multiple === true);
	const contentLocale = createMemo(
		() => contentLocaleStore.get.contentLocale ?? "",
	);
	const selectedDocumentValues = createMemo<RelationFieldValue[]>(() =>
		selectedDocuments().map((document) => ({
			id: document.id,
			collectionKey: document.collectionKey,
		})),
	);
	const pageBuilderCollections = createMemo(() =>
		pageBuilderState.documentState?.collections?.(),
	);

	// ----------------------------------------
	// Queries
	const collectionQuery = api.collections.useGetSingle({
		queryParams: {
			location: {
				collectionKey: collectionKey,
			},
		},
		enabled: () =>
			pageBuilderCollections() === undefined &&
			!!collectionKey() &&
			activeReadable(),
	});

	// ----------------------------------------
	// Memos
	const activeCollection = createMemo(() => {
		const activeKey = collectionKey();
		return (
			pageBuilderCollections()?.find(
				(collection) => collection.key === activeKey,
			) ?? collectionQuery.data?.data
		);
	});
	const getCollectionFieldIncludes = createMemo(() =>
		collectionFieldIncludes(activeCollection()),
	);
	const getListingRefIncludes = createMemo(() =>
		documentListingRefIncludes(getCollectionFieldIncludes()),
	);

	// ----------------------------------------
	// Queries
	const collectionsQuery = api.collections.useGetAll({
		queryParams: {
			include: {
				fields: true,
			},
		},
		enabled: () =>
			pageBuilderCollections() === undefined &&
			(allowedCollectionKeys().length > 1 ||
				getCollectionFieldIncludes().some(
					(field) => field.type === "relation",
				)),
	});
	const collections = createMemo(
		() => pageBuilderCollections() ?? collectionsQuery.data?.data ?? [],
	);
	const collectionIsLoading = createMemo(() =>
		pageBuilderCollections() === undefined
			? collectionQuery.isLoading
			: pageBuilderState.documentState?.collectionsQuery.isLoading === true,
	);
	const collectionIsError = createMemo(() =>
		pageBuilderCollections() === undefined
			? collectionQuery.isError
			: pageBuilderState.documentState?.collectionsQuery.isError === true,
	);
	const documents = api.documents.useGetMultiple({
		queryParams: {
			queryString: searchParams.queryString,
			location: {
				collectionKey: collectionKey,
				versionType: "latest",
			},
			filters: {
				isDeleted: 0,
				"id:!=": excludedDocumentId,
			},
			include: {
				"refs.media": () => getListingRefIncludes()["refs.media"],
				"refs.documents": () => getListingRefIncludes()["refs.documents"],
				"refs.users": () => getListingRefIncludes()["refs.users"],
				"refs.agents": () => getListingRefIncludes()["refs.agents"],
			},
		},
		enabled: () =>
			searchParams.ready() &&
			activeCollection() !== undefined &&
			activeCollection()?.mode !== "single" &&
			filterSchemaContextKey() === filterSchemaContext(),
	});
	const documentsList = useScopedListState(documents, collectionKey);
	const singleDocument = api.documents.useGetSingle({
		queryParams: {
			location: {
				collectionKey: collectionKey,
				id: () => activeCollection()?.documentId ?? undefined,
				version: "latest",
			},
			//* single-document consumers (including variables) need the full field
			//* payload; the endpoint only loads fields when refs or bricks are included
			include: { refs: true },
		},
		enabled: () =>
			activeCollection()?.mode === "single" &&
			typeof activeCollection()?.documentId === "number",
	});
	// ----------------------------------------
	// Memos
	const getFilterFields = createMemo(() =>
		documentFilterPanelFields(activeCollection()),
	);
	const relationCollectionData = createMemo(() => {
		const map = new Map(
			collections().map((collection) => [collection.key, collection]),
		);
		const active = activeCollection();
		if (active) map.set(active.key, active);
		return Array.from(map.values());
	});
	const relationCollectionsByKey = createMemo(
		() =>
			new Map(
				relationCollectionData().map((collection) => [
					collection.key,
					collection,
				]),
			),
	);
	const getTableHeadColumns = createMemo(() =>
		tableHeadColumns(getCollectionFieldIncludes()),
	);
	const workflowHeadColumn = createMemo(() =>
		activeCollection()?.publishing.workflow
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
	const collectionName = createMemo(() =>
		helpers.getLocaleValue({
			value: activeCollection()?.details.labels.plural,
		}),
	);
	const collectionSingularName = createMemo(
		() =>
			helpers.getLocaleValue({
				value: activeCollection()?.details.labels.singular,
			}) || T()("common.collection"),
	);
	const isSingleCollection = createMemo(
		() => activeCollection()?.mode === "single",
	);
	const singleDocumentExcluded = createMemo(
		() =>
			isSingleCollection() &&
			typeof activeCollection()?.documentId === "number" &&
			activeCollection()?.documentId === excludedDocumentId(),
	);
	const singleDocumentSelected = createMemo(() => {
		const document = singleDocument.data?.data;
		if (!document) return false;

		return selectedDocuments().some(
			(selectedDocument) =>
				selectedDocument.id === document.id &&
				selectedDocument.collectionKey === document.collectionKey,
		);
	});
	const collectionOptions = createMemo(() =>
		allowedCollectionKeys().map((collectionKey) => {
			const collection = collections().find(
				(collection) => collection.key === collectionKey,
			);
			return {
				value: collectionKey,
				label:
					helpers.getLocaleValue({
						value: collection?.details.labels.plural,
						fallback: collectionKey,
					}) || collectionKey,
			};
		}),
	);
	const documentSortOptions = createMemo(() => [
		...collectionFieldSorts(activeCollection()),
		...(activeCollection()?.orderable === true
			? [
					{
						label: T()("documents.order.sort.label"),
						key: "order",
					},
				]
			: []),
		{
			label: T()("common.updated.at"),
			key: "updatedAt",
		},
		{
			label: T()("common.created.at"),
			key: "createdAt",
		},
	]);

	// ----------------------------------------
	// Effects
	createEffect(
		() => {
			const allowed = allowedCollectionKeys();
			const active = activeCollectionKey();

			if (allowed.length === 0) return { key: undefined };
			if (active && allowed.includes(active)) return null;

			const selectedCollectionKey =
				props.selectedRefs?.[0]?.collectionKey ??
				props.selected?.[0]?.collectionKey;

			return {
				key:
					selectedCollectionKey &&
					allowed.includes(selectedCollectionKey) &&
					canReadCollection(selectedCollectionKey)
						? selectedCollectionKey
						: (allowed.find(canReadCollection) ?? allowed[0]),
			};
		},
		(next) => {
			if (next) setActiveCollectionKey(next.key);
		},
	);
	createEffect(
		() => {
			const active = collectionKey();
			//* Build filters only after the active collection's config loads.
			return Boolean(
				active &&
				activeCollection()?.key === active &&
				filterSchemaContextKey() !== filterSchemaContext(),
			);
		},
		(stale) => {
			if (!stale) return;
			untrack(resetFilterSchema);
		},
	);
	createEffect(
		() => [collectionKey(), isMultiple()] as const,
		([active, multiple]) => {
			if (!active) return;

			const changed =
				previousActiveCollectionKey !== undefined &&
				previousActiveCollectionKey !== active;
			previousActiveCollectionKey = active;

			if (changed && !multiple) setSelectedDocuments([]);
		},
	);

	// ----------------------------------------
	// Functions
	/** Resets search and builds filters before enabling the documents query. */
	const resetFilterSchema = () => {
		const filterSchema = buildDocumentFilterSchema(getFilterFields());
		const excludedId = excludedDocumentId();
		if (excludedId !== undefined) {
			filterSchema.id = numberFilter({
				defaultValue: excludedId,
				defaultOperator: "!=",
			});
		}
		searchParams.setSchema({
			filters: filterSchema,
		});
		searchParams.resetFilters();
		searchParams.setParams({
			sorts: {
				updatedAt: "desc",
			},
			pagination: {
				page: 1,
				perPage: searchParams.pagination().perPage,
			},
		});
		setFilterPanelOpen(false);
		setFilterSchemaContextKey(filterSchemaContext());
	};

	const toggleSelectedDocument = (document: InternalCollectionDocument) => {
		const nextRef = documentResponseToRef(document);
		setSelectedRecords((prev) => {
			const next = new Map(prev);
			next.set(`${document.collectionKey}:${document.id}`, document);
			return next;
		});

		setSelectedDocuments((prev) => {
			const exists = prev.some(
				(selectedDocument) =>
					selectedDocument.id === nextRef.id &&
					selectedDocument.collectionKey === nextRef.collectionKey,
			);
			if (exists) {
				return prev.filter(
					(selectedDocument) =>
						selectedDocument.id !== nextRef.id ||
						selectedDocument.collectionKey !== nextRef.collectionKey,
				);
			}

			if (!isMultiple()) {
				return [nextRef];
			}

			return [...prev, nextRef];
		});
	};
	const confirmSelection = () => {
		props.onSelect({
			value: selectedDocumentValues(),
			refs: selectedDocuments(),
			documents: selectedDocuments().flatMap((ref) => {
				const record = selectedRecords().get(`${ref.collectionKey}:${ref.id}`);
				return record ? [record] : [];
			}),
		});
	};

	// ----------------------------------------
	// Render
	return (
		<div class="flex flex-col h-full">
			<div class="mb-4 flex gap-2.5 flex-wrap items-center justify-between">
				<div class="flex gap-2.5 flex-wrap items-center">
					<FilterToggle
						open={!isSingleCollection() && filterSectionOpen()}
						onOpenChange={setFilterPanelOpen}
						queryState={searchParams}
						active={!isSingleCollection() && searchParams.hasFiltersApplied()}
						disabled={
							isSingleCollection() ||
							!activeReadable() ||
							getFilterFields().length === 0
						}
						onReset={searchParams.clearFilters}
					/>
					<QuerySort
						sorts={documentSortOptions()}
						queryState={searchParams}
						disabled={isSingleCollection() || !activeReadable()}
					/>
					{props.topbarSlot}
					<Show when={allowedCollectionKeys().length > 1}>
						<div class="w-56 max-w-full">
							<Select
								id="document-select-collection"
								name="document-select-collection"
								value={collectionKey()}
								onChange={(value) => {
									if (typeof value === "string") {
										setActiveCollectionKey(value);
									}
								}}
								options={collectionOptions()}
								size="sm"
							/>
						</div>
					</Show>
				</div>
				<PerPageSelect
					options={[10, 20, 40]}
					queryState={searchParams}
					disabled={isSingleCollection() || !activeReadable()}
				/>
			</div>

			<Show when={!isSingleCollection() && activeReadable()}>
				<FilterPanel
					open={filterSectionOpen()}
					onOpenChange={setFilterPanelOpen}
					subject={collectionName()}
					preserveSubjectCase={true}
					fields={getFilterFields()}
					queryState={searchParams}
					embedded={true}
				/>
			</Show>

			<Show
				when={activeReadable()}
				fallback={
					<div class="flex flex-1 items-center justify-center rounded-md border border-border bg-card">
						<ErrorState
							icon={<TbOutlineLock />}
							title={T()("permissions.denied.title")}
							description={T()("permissions.denied.description")}
						/>
					</div>
				}
			>
				<Show
					when={isSingleCollection() && activeCollection()}
					fallback={
						<>
							<QueryBoundary
								error={documents.isLoadingError || collectionIsError()}
								empty={documents.data?.data.length === 0}
								queryState={searchParams}
								onResetFilters={searchParams.clearFilters}
								emptyFallback={
									<EmptyState
										title={T()("empty.states.documents.title", {
											collectionMultiple: collectionName(),
										})}
										description={T()(
											"empty.states.documents.select.description",
											{
												collectionMultiple: collectionName().toLowerCase(),
												collectionSingle:
													collectionSingularName().toLowerCase(),
											},
										)}
									/>
								}
								class={"flex-1 h-full bg-card border border-border rounded-md"}
							>
								<Table.Root
									id={`documents.list.${activeCollection()?.key ?? ""}`}
									rowCount={documents.data?.data.length || 0}
									queryState={searchParams}
									columns={[
										{
											label: "",
											key: "select",
										},
										...getTableHeadColumns(),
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
										},
									]}
									loading={documentsList.loading() || collectionIsLoading()}
									stale={documentsList.stale()}
									padding="sm"
									variant="secondary"
								>
									<For keyed={false} each={documents.data?.data || []}>
										{(doc, i) => (
											<DocumentTableRow
												index={i}
												document={doc()}
												refs={documents.data?.refs}
												fieldInclude={getCollectionFieldIncludes()}
												collection={activeCollection() as Collection}
												collectionsByKey={relationCollectionsByKey()}
												contentLocale={contentLocale()}
												onClick={() => toggleSelectedDocument(doc())}
												current={false}
												selection={{
													selected: selectedDocuments().some(
														(selectedDocument) =>
															selectedDocument.id === doc().id &&
															selectedDocument.collectionKey ===
																doc().collectionKey,
													),
													onChange: () => toggleSelectedDocument(doc()),
													disabled: props.disabledDocuments?.some(
														(disabled) =>
															disabled.id === doc().id &&
															disabled.collectionKey === doc().collectionKey,
													),
												}}
											/>
										)}
									</For>
								</Table.Root>
							</QueryBoundary>
							<Pagination
								queryState={searchParams}
								pagination={documents.data?.pagination}
								loading={documentsList.loading()}
								variant="inline"
							/>
						</>
					}
				>
					{(activeCollection) => (
						<DocumentSelectSingle
							collection={activeCollection()}
							document={singleDocument.data?.data}
							contentLocale={contentLocale()}
							isLoading={
								collectionIsLoading() ||
								(typeof activeCollection().documentId === "number" &&
									singleDocument.isLoading)
							}
							isError={collectionIsError() || singleDocument.isError}
							isExcluded={singleDocumentExcluded()}
							selected={singleDocumentSelected()}
							onSelect={() => {
								const document = singleDocument.data?.data;
								if (document) toggleSelectedDocument(document);
							}}
						/>
					)}
				</Show>
			</Show>
			<Drawer.Footer class="-mx-4 md:-mx-6">
				<div class="flex flex-wrap items-center gap-3">
					<p class="text-sm text-subtitle">
						{selectedDocuments().length} {T()("common.selected").toLowerCase()}
					</p>
				</div>
				<Drawer.Actions>
					<Button
						type="button"
						variant="outline"
						size="md"
						onClick={props.onClose}
					>
						{T()("common.close")}
					</Button>
					<Button
						type="button"
						variant="primary"
						size="md"
						onClick={confirmSelection}
					>
						{T()("common.confirm")}
					</Button>
				</Drawer.Actions>
			</Drawer.Footer>
		</div>
	);
};

export default DocumentSelectDrawer;
