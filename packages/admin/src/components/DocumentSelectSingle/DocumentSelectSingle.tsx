import type { Collection, InternalCollectionDocument } from "@types";
import { TbOutlineCheck } from "solid-icons/tb";
import { type Component, createMemo, For, Show } from "solid-js";
import Skeleton from "@/components/Skeleton/Skeleton";
import T from "@/translations";
import { getDocumentReferencePreviewFields } from "@/utils/document-table-helpers";
import helpers from "@/utils/helpers";
import { documentResponseToRef } from "@/utils/relation-field-helpers";

interface DocumentSelectSingleProps {
	collection: Collection;
	document?: InternalCollectionDocument;
	contentLocale: string;
	isLoading: boolean;
	isError: boolean;
	isExcluded: boolean;
	selected: boolean;
	onSelect: () => void;
}

const DocumentSelectSingle: Component<DocumentSelectSingleProps> = (props) => {
	// ----------------------------------------
	// Memos
	const documentRef = createMemo(() =>
		props.document ? documentResponseToRef(props.document) : undefined,
	);
	const collectionLabel = createMemo(() =>
		helpers.getLocaleValue({
			value: props.collection.details.labels.plural,
			fallback: props.collection.key,
		}),
	);
	const documentTitle = createMemo(
		() =>
			`${collectionLabel()} · ${T()("common.document")} #${
				props.document?.id ?? "?"
			}`,
	);
	const previewFields = createMemo(() =>
		getDocumentReferencePreviewFields({
			collection: props.collection,
			documentRef: documentRef(),
			contentLocale: props.contentLocale,
		}),
	);

	// ----------------------------------------
	// Render
	return (
		<div class="flex min-h-0 grow flex-col">
			<Show
				when={!props.isLoading}
				fallback={
					<Skeleton class="flex min-h-36 grow flex-col">
						<span class="skeleton grow rounded-lg" />
					</Skeleton>
				}
			>
				<Show
					when={!props.isError && props.document && !props.isExcluded}
					fallback={
						<div class="flex min-h-36 grow items-center justify-center rounded-lg border border-border bg-input p-6 text-center">
							<p class="max-w-lg text-sm text-subtitle">
								{props.isError
									? T()("errors.generic.message")
									: props.isExcluded
										? T()("documents.select.single.excluded")
										: T()("documents.select.single.empty")}
							</p>
						</div>
					}
				>
					<label class="relative block cursor-pointer overflow-hidden rounded-lg border border-border bg-input transition-colors hover:border-primary-low-border hover:bg-background-hover">
						<input
							type="checkbox"
							checked={props.selected}
							onChange={props.onSelect}
							class="peer sr-only"
							aria-label={documentTitle()}
						/>
						<span class="pointer-events-none absolute inset-0 rounded-lg peer-focus-visible:outline-2 peer-focus-visible:-outline-offset-2 peer-focus-visible:outline-primary-low-border" />
						<div class="flex items-start gap-3 px-3 py-2.5">
							<span
								class={[
									"flex h-5 w-5 min-w-5 items-center justify-center rounded-md border border-border bg-input text-secondary-foreground transition-colors",
									{
										"border-secondary-hover bg-secondary": props.selected,
									},
								]}
								aria-hidden="true"
							>
								<Show when={props.selected}>
									<TbOutlineCheck size={10} />
								</Show>
							</span>
							<p class="min-w-0 grow truncate text-sm font-medium text-title mb-0!">
								{documentTitle()}
							</p>
						</div>
						<Show when={previewFields().length > 0}>
							<div
								class={[
									"grid grid-cols-1 border-border border-t",
									{
										"sm:grid-cols-2": previewFields().length === 2,
										"sm:grid-cols-3": previewFields().length >= 3,
									},
								]}
							>
								<For each={previewFields()}>
									{(field, index) => (
										<div
											class={[
												"min-w-0 border-border px-3 py-2.5 sm:not-first:border-l",
												{
													"border-t": index() > 0,
													"sm:border-t-0": index() > 0,
												},
											]}
											title={`${field.label}: ${field.value}`}
										>
											<p class="truncate text-2xs font-medium text-muted mb-0!">
												{field.label}
											</p>
											<p class="mt-0.5 truncate text-xs text-subtitle mb-0!">
												{field.value}
											</p>
										</div>
									)}
								</For>
							</div>
						</Show>
					</label>
				</Show>
			</Show>
		</div>
	);
};

export default DocumentSelectSingle;
