import type { FieldError } from "@types";
import classNames from "classnames";
import {
	type Accessor,
	type Component,
	createEffect,
	createMemo,
	createSignal,
	For,
	onSettled,
	Show,
} from "solid-js";
import BrickSlots from "@/components/BrickSlots/BrickSlots";
import { DynamicField } from "@/components/DynamicField/DynamicField";
import { TabField } from "@/components/TabField/TabField";
import { useBrickStore } from "@/hooks/useBrickStore/useBrickStore";
import { useDocumentLocalization } from "@/hooks/useDocumentLocalization/useDocumentLocalization";
import { FieldAccessProvider } from "@/hooks/useFieldAccess/useFieldAccess";
import { FieldRenderStateProvider } from "@/hooks/useFieldRenderState/useFieldRenderState";
import {
	FieldScopeProvider,
	useFieldEnvironment,
} from "@/hooks/useFieldScope/useFieldScope";
import type { BrickData } from "@/store/brickStore/brickStore";
import userPreferencesStore from "@/store/userPreferencesStore/userPreferencesStore";
import type {
	CollectionBrickConfig,
	CollectionFieldConfig,
	CollectionFieldConfigByType,
} from "@/types/collection-config";
import {
	evaluateFieldVisibility,
	type FieldConditionScope,
} from "@/utils/field-condition-helpers";
import filterReadableFieldConfigs from "@/utils/filter-readable-field-configs";
import resolveFieldAccess from "@/utils/resolve-field-access";
import { flattenStructuralScopeConfigs } from "@/utils/structural-field-helpers";

interface BrickProps {
	brickConfig?: CollectionBrickConfig;
	id?: string;
	open: boolean;
	brick: BrickData;
	brickIndex: number;
	configFields: CollectionFieldConfig[];
	labelledby?: string;
	fieldErrors: FieldError[];
	missingFieldColumns: string[];
	collectionKey?: string;
	documentId?: number;
	contentLocale?: Accessor<string | undefined>;
	/** Narrows the locales fields can be translated into. Defaults to the document's locales. */
	contentLocales?: Accessor<string[]>;
	options: {
		padding?: "16" | "24";
		bleedTop?: boolean;
		/** Runs tabs to the edges and top of a `group/collection-fields` parent, like page tabs. */
		edgeTabs?: boolean;
	};
}

export const BrickBody: Component<BrickProps> = (props) => {
	// -------------------------------
	// State
	const brickStore = useBrickStore();
	const [getActiveTab, setActiveTab] = createSignal<string>();
	const documentLocalization = useDocumentLocalization();
	const fieldEnvironment = useFieldEnvironment({
		contentLocale: () => contentLocale(),
		collectionKey: () => props.collectionKey,
		locales: props.contentLocales,
	});

	// ----------------------------------
	// Memos
	const configFields = createMemo(() => props.configFields || []);
	const brickAccess = createMemo(() =>
		resolveFieldAccess(props.brickConfig?.permissions),
	);
	const contentLocale = createMemo(
		() => props.contentLocale?.() ?? documentLocalization.contentLocale() ?? "",
	);
	const flattenedConfigFields = createMemo(() =>
		flattenStructuralScopeConfigs(configFields()),
	);
	const conditionScopes = createMemo<FieldConditionScope[]>(() => [
		{
			configFields: flattenedConfigFields(),
			fields: props.brick.fields,
		},
	]);
	const allTabs = createMemo(() =>
		configFields()
			.filter(
				(field): field is CollectionFieldConfigByType<"tab"> =>
					field.type === "tab" &&
					resolveFieldAccess(field.permissions, brickAccess()) !== "hidden",
			)
			.filter((field) => {
				if (!field.ui?.condition) return true;

				return evaluateFieldVisibility({
					fieldConfig: field,
					scopes: conditionScopes(),
					contentLocale: contentLocale(),
					defaultLocale: documentLocalization.defaultLocale(),
				});
			}),
	);
	const brickIndex = createMemo(() => props.brickIndex);
	const collectionKey = createMemo(() => props.collectionKey);
	const brickKey = createMemo(() => {
		if (props.brick.type === "collection-fields") return undefined;
		return props.brick.key;
	});
	const brickRef = createMemo(() => props.brick.ref);
	const brickOrder = createMemo(() => props.brick.order);
	const documentId = createMemo(() => props.documentId);
	const uiPreferenceScope = createMemo(() => {
		const currentCollectionKey = collectionKey();
		const currentDocumentId = documentId();
		if (!currentCollectionKey || currentDocumentId === undefined) return null;

		return {
			brickRef: brickRef(),
			collectionKey: currentCollectionKey,
			documentId: currentDocumentId,
		};
	});
	const missingFieldColumns = createMemo(() => props.missingFieldColumns);
	const fieldsByKey = createMemo(() => {
		return new Map(props.brick.fields.map((field) => [field.key, field]));
	});
	//* Mount on first open and keep the content mounted.
	const contentMounted = createMemo<boolean>(
		(mounted = false) => mounted || props.open,
	);

	// ----------------------------------
	// Effects
	createEffect(
		() => {
			if (configFields().length === 0) return undefined;

			return {
				brickIndex: brickIndex(),
				fieldConfig: filterReadableFieldConfigs(configFields(), brickAccess()),
				locales: documentLocalization.localeCodes(),
			};
		},
		(params) => {
			if (params) brickStore.get.ensureFields(params);
		},
	);

	onSettled(() => {
		userPreferencesStore.cleanupBuilderEntries();

		const preferenceScope = uiPreferenceScope();
		if (preferenceScope && allTabs().length > 0) {
			const savedTab =
				userPreferencesStore.getBuilderActiveTab(preferenceScope);
			const tabExists = allTabs().some((tab) => tab.key === savedTab);

			if (savedTab && tabExists) {
				setActiveTab(savedTab);
			} else {
				const firstTab = allTabs()[0]?.key;
				if (firstTab) setActiveTab(firstTab);
			}
		} else if (getActiveTab() === undefined) {
			const firstTab = allTabs()[0]?.key;
			if (firstTab) setActiveTab(firstTab);
		}
	});

	//* select the first visible tab when the active tab is missing or hidden by a condition
	createEffect(
		() => [allTabs(), getActiveTab()] as const,
		([tabs, activeTab]) => {
			if (tabs.length === 0) return;
			if (!activeTab || !tabs.some((tab) => tab.key === activeTab)) {
				setActiveTab(tabs[0]?.key);
			}
		},
	);

	createEffect(
		() => [getActiveTab(), uiPreferenceScope()] as const,
		([activeTab, preferenceScope]) => {
			if (activeTab && preferenceScope) {
				userPreferencesStore.setBuilderActiveTab(preferenceScope, activeTab);
			}
		},
	);

	// ----------------------------------
	// Render
	return (
		<div
			id={props.id}
			class={classNames(
				"transform-gpu origin-top duration-200 transition-all",
				{
					"scale-y-100 h-auto opacity-100 visible": props.open,
					"scale-y-0 h-0 opacity-0 invisible overflow-hidden": !props.open,
				},
			)}
			aria-labelledby={props.labelledby}
		>
			<div
				class={classNames({
					"p-4 pt-0": props.options.padding === "16",
					"p-6": props.options.padding === "24",
					"pt-4!": props.options.bleedTop && allTabs().length > 0,
					"pt-0!": props.options.bleedTop && allTabs().length === 0,
				})}
			>
				<Show when={contentMounted()}>
					<FieldAccessProvider access={brickAccess}>
						<FieldRenderStateProvider
							brickOrder={brickOrder}
							brickIndex={brickIndex}
							collectionKey={collectionKey}
							brickKey={brickKey}
							documentId={documentId}
							contentLocale={contentLocale}
							defaultLocale={documentLocalization.defaultLocale}
							contentLocales={
								props.contentLocales ?? documentLocalization.localeCodes
							}
							missingFieldColumns={missingFieldColumns}
							brickRef={brickRef}
						>
							<FieldScopeProvider
								environment={fieldEnvironment}
								level={{
									brickIndex,
									configs: configFields,
									fields: () => props.brick.fields,
									errors: () => props.fieldErrors,
									access: brickAccess,
								}}
							>
								<BrickSlots
									open={props.open}
									config={props.brickConfig}
									errors={props.fieldErrors}
									brick={props.brick}
									collectionKey={props.collectionKey}
									contentLocale={contentLocale()}
								>
									<div class="@container/fields grid grid-cols-12 gap-3">
										<Show when={allTabs().length > 0}>
											<TabField
												tabs={allTabs()}
												setActiveTab={setActiveTab}
												getActiveTab={getActiveTab}
												fieldErrors={props.fieldErrors}
												class={classNames("col-span-12 mb-1", {
													"-mx-4 -mt-2 [--tabs-inset:1rem] [--tabs-surface:var(--color-card)]":
														props.options.padding === "16",
													"-mx-6 [--tabs-inset:1.5rem]":
														props.options.padding === "24",
													"-mt-6": props.options.bleedTop,
													"-mx-4 [--tabs-inset:1rem] md:-mx-6 md:mb-3 md:[--tabs-inset:1.5rem] group-first/collection-fields:-mt-4 md:group-first/collection-fields:-mt-6 [&_[data-tabs-item]]:h-11":
														props.options.edgeTabs,
												})}
											/>
										</Show>
										<For keyed={false} each={configFields()}>
											{(config) => (
												<DynamicField
													fields={props.brick.fields}
													fieldsByKey={fieldsByKey}
													fieldConfig={config()}
													activeTab={getActiveTab}
													fieldErrors={props.fieldErrors}
													conditionScopes={conditionScopes}
												/>
											)}
										</For>
									</div>
								</BrickSlots>
							</FieldScopeProvider>
						</FieldRenderStateProvider>
					</FieldAccessProvider>
				</Show>
			</div>
		</div>
	);
};
