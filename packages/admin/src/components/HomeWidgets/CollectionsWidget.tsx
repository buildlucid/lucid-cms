import { A } from "@solidjs/router";
import type { Collection } from "@types";
import { TbOutlineChevronDown, TbOutlinePlus } from "solid-icons/tb";
import {
	type Component,
	createEffect,
	createMemo,
	createSignal,
	For,
	Index,
	Show,
} from "solid-js";
import { getCollectionNavigationHref } from "@/components/CollectionNavLink/CollectionNavLink";
import HomeCard from "@/components/HomeCard/HomeCard";
import type { HomeWidgetSize } from "@/components/HomeWidgets/types";
import api from "@/services/api";
import T from "@/translations";
import helpers from "@/utils/helpers";
import homeMemory from "@/utils/home-memory";
import {
	getCreatableCollections,
	getReadableCollections,
} from "@/utils/home-widgets";
import { getDocumentRoute } from "@/utils/route-helpers";

const widgetKey = "lucid.collections";
const collapsedCount = 6;

/**
 * A launcher for the collections the user can open: a grid of tiles, each
 * with a shortcut to create a document where the user may.
 */
const CollectionsWidget: Component<{ size: HomeWidgetSize }> = () => {
	// ----------------------------------------
	// State & Hooks
	const [expanded, setExpanded] = createSignal(false);
	const loadingCount = homeMemory.rows(widgetKey) ?? 4;

	// ----------------------------------------
	// Queries
	const collections = api.collections.useGetAll({ queryParams: {} });

	// ----------------------------------------
	// Memos
	const readable = createMemo(() =>
		getReadableCollections(collections.data?.data ?? []),
	);
	const visible = createMemo(() =>
		expanded() ? readable() : readable().slice(0, collapsedCount),
	);
	const creatable = createMemo(
		() =>
			new Set(
				getCreatableCollections(collections.data?.data ?? [])
					.filter((collection) => collection.mode === "multiple")
					.map((collection) => collection.key),
			),
	);

	// ----------------------------------------
	// Effects
	createEffect(() => {
		if (collections.isSuccess) {
			homeMemory.rememberRows(widgetKey, readable().length);
		}
	});

	// ----------------------------------------
	// Functions
	const label = (collection: Collection, form: "plural" | "singular") =>
		helpers.getLocaleValue({
			value: collection.details.labels[form],
			fallback: collection.key,
		}) || collection.key;

	// ----------------------------------------
	// Render
	return (
		<HomeCard title={T()("home.widget.collections.label")} padding="md">
			<ul class="grid grid-cols-1 gap-2 @sm:grid-cols-2 @3xl:grid-cols-3">
				<Show when={collections.isLoading}>
					<Index
						each={Array.from({
							length: Math.min(loadingCount, collapsedCount),
						})}
					>
						{() => <li class="skeleton h-10" aria-hidden="true" />}
					</Index>
				</Show>
				<For each={visible()}>
					{(collection) => (
						<li class="flex h-10 items-center rounded-md border border-border bg-input transition-colors hover:bg-card-hover">
							<A
								href={getCollectionNavigationHref(collection)}
								title={
									helpers.getLocaleValue({
										value: collection.details.description,
									}) || undefined
								}
								class="flex h-full min-w-0 grow items-center rounded-md ps-3 pe-2 focus-ring-inset"
							>
								<span class="truncate text-sm font-medium text-title">
									{label(collection, "plural")}
								</span>
							</A>
							<Show when={creatable().has(collection.key)}>
								<A
									href={getDocumentRoute("create", {
										collectionKey: collection.key,
									})}
									aria-label={T()("actions.create.dynamic", {
										name: label(collection, "singular"),
									})}
									title={T()("actions.create.dynamic", {
										name: label(collection, "singular"),
									})}
									class="me-1.5 flex size-7 shrink-0 items-center justify-center rounded-md text-icon transition-colors hover:bg-background-hover hover:text-title focus-ring"
								>
									<TbOutlinePlus size={12} />
								</A>
							</Show>
						</li>
					)}
				</For>
			</ul>
			<Show when={collections.isLoading && loadingCount > collapsedCount}>
				<span class="skeleton mt-3 block h-6 w-24" aria-hidden="true" />
			</Show>
			<Show when={readable().length > collapsedCount}>
				<button
					type="button"
					aria-expanded={expanded()}
					onClick={() => setExpanded((open) => !open)}
					class="-mx-1 mt-3 flex items-center gap-1.5 self-start rounded-md px-1 py-1 text-xs text-muted transition-colors hover:text-body focus-ring"
				>
					{expanded()
						? T()("common.show_less")
						: T()("home.widget.collections.more", {
								count: readable().length - collapsedCount,
							})}
					<TbOutlineChevronDown
						size={9}
						class="transition-transform"
						classList={{ "rotate-180": expanded() }}
					/>
				</button>
			</Show>
		</HomeCard>
	);
};

export default CollectionsWidget;
