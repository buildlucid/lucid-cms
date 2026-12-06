import type { GroupError, InternalDocumentFieldGroup } from "@types";
import classNames from "classnames";
import { TbOutlineChevronUp, TbOutlineGripHorizontal } from "solid-icons/tb";
import {
	type Accessor,
	type Component,
	createEffect,
	createMemo,
	createSignal,
	For,
	Show,
	untrack,
} from "solid-js";
import Button from "@/components/Button/Button";
import DeleteDebounceButton from "@/components/DeleteDebounceButton/DeleteDebounceButton";
import type { DragDropControls } from "@/components/DragDrop/DragDrop";
import { FieldErrorBadge } from "@/components/FieldErrorBadge/FieldErrorBadge";
import Pill from "@/components/Pill/Pill";
import Tooltip from "@/components/Tooltip/Tooltip";
import { useBrickStore } from "@/hooks/useBrickStore/useBrickStore";
import { useDocumentLocalization } from "@/hooks/useDocumentLocalization/useDocumentLocalization";
import { useFieldAccess } from "@/hooks/useFieldAccess/useFieldAccess";
import { useFieldRenderState } from "@/hooks/useFieldRenderState/useFieldRenderState";
import {
	FieldScopeProvider,
	useFieldEnvironment,
} from "@/hooks/useFieldScope/useFieldScope";
import T from "@/translations/index";
import type { CollectionFieldConfigByType } from "@/types/collection-config";
import type { DynamicFieldRenderer } from "@/types/custom-fields";
import brickHelpers from "@/utils/brick-helpers";
import type { FieldConditionScope } from "@/utils/field-condition-helpers";
import helpers from "@/utils/helpers";
import { getPreviewStructureId } from "@/utils/preview-focus-dom";
import {
	countFieldErrors,
	flattenStructuralScopeConfigs,
} from "@/utils/structural-field-helpers";

interface GroupBodyProps {
	renderField: DynamicFieldRenderer;
	fieldConfig: CollectionFieldConfigByType<"repeater">;
	groupRef: string;
	groupPath: string;
	pathPrefix: Array<string | number>;
	group: Accessor<InternalDocumentFieldGroup | undefined>;
	dragDrop: DragDropControls;
	repeaterKey: string;
	dragDropKey: string;
	groupIndex: Accessor<number>;
	repeaterDepth: number;
	parentRepeaterKey: string | undefined;
	parentRef: string | undefined;
	groupErrors: GroupError[];
	conditionScopes?: Accessor<FieldConditionScope[]>;
}

export const GroupBody: Component<GroupBodyProps> = (props) => {
	// -------------------------------
	// State & Hooks
	const brickStore = useBrickStore();
	const fieldRenderState = useFieldRenderState();
	const localization = useDocumentLocalization();
	//* the repeater's own access, which its items' fields can only narrow
	const repeaterAccess = useFieldAccess();
	const fieldEnvironment = useFieldEnvironment({
		contentLocale: fieldRenderState.contentLocale,
		collectionKey: fieldRenderState.collectionKey,
		locales: fieldRenderState.contentLocales,
	});
	//* starts from the group's first state, then stays mounted once opened
	const [childrenMounted, setChildrenMounted] = createSignal(
		untrack(() => props.group()?.open === true),
	);

	// -------------------------------
	// Memos
	const group = createMemo(() => props.group());
	const ref = createMemo(() => props.groupRef);
	const groupPath = createMemo(() => props.groupPath);
	const parentRef = createMemo(() => props.parentRef);
	const parentRepeaterKey = createMemo(() => props.parentRepeaterKey);
	const repeaterKey = createMemo(() => props.repeaterKey);
	const configChildrenFields = createMemo(() => props.fieldConfig.fields);
	const nextRepeaterDepth = createMemo(() => props.repeaterDepth + 1);
	const groupFields = createMemo(() => {
		return group()?.fields || [];
	});
	const groupFieldsByKey = createMemo(() => {
		return new Map(groupFields().map((field) => [field.key, field]));
	});
	const flattenedConfigChildrenFields = createMemo(() =>
		flattenStructuralScopeConfigs(configChildrenFields() || []),
	);
	const conditionScopes = createMemo<FieldConditionScope[]>(() => [
		{
			configFields: flattenedConfigChildrenFields(),
			fields: groupFields(),
		},
		...(props.conditionScopes?.() ?? []),
	]);
	const groupOpen = createMemo(() => group()?.open === true);
	const previewTriggerId = createMemo(() =>
		getPreviewStructureId({
			brickIndex: fieldRenderState.brickIndex(),
			type: "group",
			path: props.pathPrefix,
		}),
	);
	const disabled = createMemo(
		() =>
			props.fieldConfig.ui?.disabled ||
			brickStore.get.locked ||
			localization.editableLocales() !== null,
	);
	const groupError = createMemo(() => {
		return props.groupErrors.find((g) => {
			return g.ref === ref();
		});
	});
	const fieldErrors = createMemo(() => {
		return groupError()?.fields;
	});
	const errorCount = createMemo(() => countFieldErrors(fieldErrors() ?? []));
	const titlePreview = createMemo(() => {
		const firstTextConfig = flattenedConfigChildrenFields().find(
			// include textarea as it's also "text input" content
			(f) => f.type === "text" || f.type === "textarea",
		) as
			| CollectionFieldConfigByType<"text">
			| CollectionFieldConfigByType<"textarea">
			| undefined;

		if (!firstTextConfig) return "";

		const data = groupFieldsByKey().get(firstTextConfig.key);
		if (!data) return "";

		const value = brickHelpers.getFieldValue<string>({
			fieldData: data,
			// oxlint-disable-next-line typescript/no-explicit-any -- shared helper expects a compatible fieldConfig
			fieldConfig: firstTextConfig as any,
			contentLocale: fieldRenderState.contentLocale(),
		});

		if (typeof value !== "string") return "";

		const trimmed = value.trim();
		if (!trimmed) return "";

		return trimmed.length > 60 ? `${trimmed.slice(0, 60)}…` : trimmed;
	});

	// -------------------------------
	// Effects
	createEffect(groupOpen, (open) => {
		if (open) setChildrenMounted(true);
	});

	// -------------------------------
	// Functions
	const toggleDropdown = () => {
		brickStore.get.toggleGroupOpen({
			brickIndex: fieldRenderState.brickIndex(),
			repeaterKey: repeaterKey(),
			ref: ref(),
			parentRef: parentRef(),
			parentRepeaterKey: parentRepeaterKey(),
		});
	};

	// -------------------------------
	// Render
	return (
		<div
			style={{
				"view-transition-name": `group-item-${ref()}`,
			}}
			data-dragkey={props.dragDropKey}
			class={classNames("w-full", {
				"opacity-60": props.dragDrop.getDragging()?.ref === ref(),
			})}
			onDragStart={(e) =>
				props.dragDrop.onDragStart(e, {
					ref: ref(),
					key: props.dragDropKey,
				})
			}
			onDragEnd={(e) => props.dragDrop.onDragEnd(e)}
			onDragEnter={(e) =>
				props.dragDrop.onDragEnter(e, {
					ref: ref(),
					key: props.dragDropKey,
				})
			}
			onDragOver={(e) => props.dragDrop.onDragOver(e)}
		>
			<div
				id={previewTriggerId()}
				data-preview-focus-open={groupOpen() ? "true" : "false"}
				class={classNames(
					"w-full bg-card hover:bg-card-hover focus-ring-inset cursor-pointer px-3 py-3 flex justify-between items-center transition-colors",
					{
						"bg-danger-low": errorCount() > 0,
						"ring-1 ring-inset ring-primary":
							props.dragDrop.getDraggingTarget()?.ref === ref(),
					},
				)}
				onClick={toggleDropdown}
				onKeyDown={(e) => {
					if (e.key === "Enter" || e.key === " ") {
						e.preventDefault();
						toggleDropdown();
					}
				}}
				aria-expanded={groupOpen() ? "true" : "false"}
				aria-controls={`accordion-content-${ref()}`}
				role="button"
				tabindex="0"
			>
				<div class="flex items-center min-w-0 gap-2">
					<Tooltip
						content={T()("common.change.order")}
						class="text-muted hover:text-primary-hover transition-colors cursor-grab active:cursor-grabbing focus-ring disabled:hover:text-icon! disabled:opacity-50 disabled:cursor-not-allowed"
						onDragStart={(e) =>
							props.dragDrop.onDragStart(e, {
								ref: ref(),
								key: props.dragDropKey,
							})
						}
						onDragEnd={(e) => props.dragDrop.onDragEnd(e)}
						onDragEnter={(e) =>
							props.dragDrop.onDragEnter(e, {
								ref: ref(),
								key: props.dragDropKey,
							})
						}
						onDragOver={(e) => props.dragDrop.onDragOver(e)}
						draggable={disabled() === false ? "true" : "false"}
						disabled={disabled()}
					>
						<TbOutlineGripHorizontal size={14} />
					</Tooltip>
					<div class="min-w-0 flex items-center gap-2">
						<Pill variant="outline" class="shrink-0">
							#{props.groupIndex() + 1}
						</Pill>
						<h3
							data-preview-focus-label
							class="flex min-w-0 items-center text-sm text-subtitle font-medium"
						>
							<span class="truncate">
								<Show when={titlePreview()}>{titlePreview()}</Show>
								<Show when={!titlePreview()}>
									{helpers.getLocaleValue({
										value: props.fieldConfig.details?.label,
									})}
								</Show>
							</span>
						</h3>
					</div>
				</div>
				<div class="flex items-center gap-1">
					<FieldErrorBadge count={errorCount()} compact class="mr-1" />
					<DeleteDebounceButton
						callback={() => {
							brickStore.get.removeRepeaterGroup({
								brickIndex: fieldRenderState.brickIndex(),
								repeaterKey: repeaterKey(),
								targetRef: ref(),
								ref: parentRef(),
								parentRepeaterKey: parentRepeaterKey(),
							});
						}}
						disabled={disabled()}
					/>
					<Button
						type="button"
						variant="ghost"
						size="xs"
						shape="square"
						tabindex="-1"
						tooltip={
							groupOpen() ? T()("builder.collapse") : T()("builder.expand")
						}
						class={classNames(
							"text-muted hover:text-icon-hover transition-all duration-200",
							{
								"transform rotate-180": groupOpen(),
							},
						)}
					>
						<TbOutlineChevronUp size={14} />
					</Button>
				</div>
			</div>
			<div
				id={`accordion-content-${ref()}`}
				class={classNames(
					"bg-background transform-gpu origin-top overflow-hidden w-full duration-200 transition-all",
					{
						"scale-y-100 h-auto opacity-100 visible": groupOpen(),
						"scale-y-0 h-0 opacity-0 invisible": !groupOpen(),
					},
				)}
			>
				<FieldScopeProvider
					environment={fieldEnvironment}
					level={{
						brickIndex: fieldRenderState.brickIndex,
						groupRef: ref(),
						repeaterKey: repeaterKey(),
						configs: configChildrenFields,
						fields: groupFields,
						errors: fieldErrors,
						access: repeaterAccess,
					}}
				>
					<div class="border-t border-border p-3 md:p-4 grid grid-cols-12 gap-3">
						<For
							keyed={false}
							each={childrenMounted() ? configChildrenFields() : []}
						>
							{(config) => (
								<props.renderField
									fieldConfig={config()}
									fields={groupFields()}
									fieldsByKey={groupFieldsByKey}
									groupRef={ref()}
									groupPath={groupPath()}
									repeaterKey={repeaterKey()}
									repeaterDepth={nextRepeaterDepth()}
									pathPrefix={props.pathPrefix}
									fieldErrors={fieldErrors() || []}
									conditionScopes={conditionScopes}
								/>
							)}
						</For>
					</div>
				</FieldScopeProvider>
			</div>
		</div>
	);
};
