import classNames from "classnames";
import {
	type Component,
	createEffect,
	createMemo,
	For,
	Match,
	Show,
	Switch,
} from "solid-js";
import { CheckboxField } from "@/components/CheckboxField/CheckboxField";
import { CodeField } from "@/components/CodeField/CodeField";
import { CollapsibleField } from "@/components/CollapsibleField/CollapsibleField";
import { ColorField } from "@/components/ColorField/ColorField";
import { EmailField } from "@/components/EmailField/EmailField";
import FieldSlots from "@/components/FieldSlots/FieldSlots";
import { InputField } from "@/components/InputField/InputField";
import { JsonField } from "@/components/JsonField/JsonField";
import { LinkField } from "@/components/LinkField/LinkField";
import { MediaField } from "@/components/MediaField/MediaField";
import { RangeField } from "@/components/RangeField/RangeField";
import { RelationField } from "@/components/RelationField/RelationField";
import { RepeaterField } from "@/components/RepeaterField/RepeaterField";
import { RichTextField } from "@/components/RichTextField/RichTextField";
import { SectionField } from "@/components/SectionField/SectionField";
import { SelectField } from "@/components/SelectField/SelectField";
import { TextareaField } from "@/components/TextareaField/TextareaField";
import { UserField } from "@/components/UserField/UserField";
import { useBrickStore } from "@/hooks/useBrickStore/useBrickStore";
import { useDocumentLocalization } from "@/hooks/useDocumentLocalization/useDocumentLocalization";
import {
	FieldAccessProvider,
	useFieldAccess,
} from "@/hooks/useFieldAccess/useFieldAccess";
import { useFieldRenderState } from "@/hooks/useFieldRenderState/useFieldRenderState";
import {
	FieldTranslationProvider,
	type FieldTranslationState,
} from "@/hooks/useFieldTranslation/useFieldTranslation";
import type {
	CollectionDataFieldConfig,
	CollectionFieldConfigByType,
} from "@/types/collection-config";
import type { DynamicFieldProps } from "@/types/custom-fields";
import { evaluateFieldVisibility } from "@/utils/field-condition-helpers";
import isLocaleLockedField from "@/utils/is-locale-locked-field";
import { getPreviewFieldId } from "@/utils/preview-focus-dom";
import resolveFieldAccess from "@/utils/resolve-field-access";

/** Maps `ui.width` onto the 12-column grid. Narrow field containers span the full row. */
const fieldWidthClasses: Record<number, string> = {
	12: "col-span-12",
	8: "col-span-12 @min-[32rem]/fields:col-span-8",
	6: "col-span-12 @min-[32rem]/fields:col-span-6",
	4: "col-span-12 @min-[32rem]/fields:col-span-4",
	3: "col-span-12 @min-[32rem]/fields:col-span-3",
};

export const DynamicField: Component<DynamicFieldProps> = (props) => {
	// -------------------------------
	// State & Hooks
	const brickStore = useBrickStore();
	const fieldRenderState = useFieldRenderState();
	const parentAccess = useFieldAccess();
	const documentLocalization = useDocumentLocalization();

	// -------------------------------
	// Memos
	//* hidden fields aren't sent by the server; locked ones render disabled and keep their stored value on save
	const access = createMemo(() => {
		const resolved = resolveFieldAccess(
			props.fieldConfig.permissions,
			parentAccess(),
		);
		const localeLocked = isLocaleLockedField({
			config: props.fieldConfig,
			editableLocales: documentLocalization.editableLocales(),
			locale: documentLocalization.contentLocale(),
		});
		return resolved === "editable" && localeLocked ? "locked" : resolved;
	});
	const fieldConfig = createMemo(() => {
		const config = props.fieldConfig;
		if (
			access() !== "locked" ||
			config.type === "tab" ||
			config.type === "section" ||
			config.type === "collapsible"
		) {
			return config;
		}
		return { ...config, ui: { ...config.ui, disabled: true } };
	});
	const slotField = createMemo(() => {
		const config = fieldConfig();
		if (
			config.type === "tab" ||
			config.type === "section" ||
			config.type === "collapsible" ||
			config.type === "repeater" ||
			config.ui?.hidden
		) {
			return undefined;
		}
		return config;
	});
	const fieldPath = createMemo(() => [
		...(props.pathPrefix ?? []),
		fieldConfig().key,
	]);
	const fieldsByKey = createMemo(() => props.fieldsByKey?.());
	const conditionVisible = createMemo(() => {
		const config = fieldConfig();
		if (!config.ui?.condition) return true;

		return evaluateFieldVisibility({
			fieldConfig: config,
			scopes: props.conditionScopes?.() ?? [],
			contentLocale: fieldRenderState.contentLocale(),
			defaultLocale: fieldRenderState.defaultLocale(),
		});
	});
	const hasMultipleLocales = createMemo(
		() => fieldRenderState.contentLocales().length > 1,
	);
	const holdsData = createMemo(
		() =>
			props.fieldConfig.type !== "tab" &&
			props.fieldConfig.type !== "section" &&
			props.fieldConfig.type !== "collapsible" &&
			access() !== "hidden",
	);
	const fieldData = createMemo(() => {
		if (!holdsData()) return;

		return (
			fieldsByKey()?.get(props.fieldConfig.key) ??
			props.fields?.find((f) => f.key === props.fieldConfig.key)
		);
	});
	const fieldErrors = createMemo(() => {
		//* repeaters dont incldue a localeCode
		//* if the field or collection doesnt support localization
		if (
			props.fieldConfig.type === "repeater" ||
			// @ts-expect-error
			fieldConfig()?.localized !== true ||
			brickStore.get.collectionLocalized !== true
		) {
			return props.fieldErrors.filter((f) => f.key === props.fieldConfig.key);
		}

		return props.fieldErrors.filter(
			(f) =>
				f.key === props.fieldConfig.key &&
				f.localeCode === fieldRenderState.contentLocale(),
		);
	});
	const fieldError = createMemo(() => fieldErrors()[0]);
	const isLocalized = createMemo(() => {
		return (
			hasMultipleLocales() &&
			// @ts-expect-error
			props.fieldConfig?.localized &&
			brickStore.get.collectionLocalized
		);
	});
	const altLocaleError = createMemo(() => {
		return props.fieldErrors.some(
			(f) =>
				f.key === props.fieldConfig.key &&
				f.localeCode &&
				f.localeCode !== fieldRenderState.contentLocale(),
		);
	});
	const activeTab = createMemo(() => {
		if (fieldConfig().type !== "tab") return true;
		return props.activeTab?.() === fieldConfig().key;
	});
	//* Keep tab contents mounted after their first activation.
	const tabBodyMounted = createMemo<boolean>((mounted = false) => {
		if (fieldConfig().type !== "tab") return false;
		return mounted || activeTab();
	});
	//* only the open translation's state, compared with the default locale's text as last saved
	const translationState = createMemo((): FieldTranslationState | null => {
		const field = fieldData();
		const locale = fieldRenderState.contentLocale();
		if (
			!field ||
			!isLocalized() ||
			locale === fieldRenderState.defaultLocale()
		) {
			return null;
		}

		const source = field.translationSources?.[locale];
		if (!source || field.sourceHash === undefined) return null;
		if (source.source !== field.sourceHash) return "outdated";
		return source.origin === "ai" ? "machine" : null;
	});
	const fieldColumnIsMissing = createMemo(() => {
		return fieldRenderState.missingFieldColumns().includes(fieldConfig().key);
	});
	const widthClass = createMemo(() => {
		if (fieldConfig().type === "tab") return fieldWidthClasses[12];

		// @ts-expect-error - not every field config type includes ui.width
		const width = fieldConfig()?.ui?.width as number | undefined;
		return fieldWidthClasses[width ?? 12] ?? fieldWidthClasses[12];
	});
	//* fields that draw their own frame rather than a label above a control
	const isBlock = createMemo(() => {
		const type = fieldConfig().type;
		return type === "section" || type === "collapsible" || type === "repeater";
	});
	const previewFieldId = createMemo(() => {
		const config = fieldConfig();
		if (
			config.type === "tab" ||
			config.type === "section" ||
			config.type === "collapsible"
		) {
			return undefined;
		}
		const ui = config.ui;
		if (ui !== undefined && "hidden" in ui && ui.hidden === true) {
			return undefined;
		}
		return (
			brickStore.idPrefix +
			getPreviewFieldId({
				brickIndex: fieldRenderState.brickIndex(),
				path: fieldPath(),
			})
		);
	});

	// -------------------------------
	// Functions
	const markTranslationChecked = () => {
		const sourceHash = fieldData()?.sourceHash;
		if (sourceHash === undefined) return;

		brickStore.get.setTranslationSource({
			brickIndex: fieldRenderState.brickIndex(),
			key: fieldConfig().key,
			ref: props.groupRef,
			repeaterKey: props.repeaterKey,
			contentLocale: fieldRenderState.contentLocale(),
			source: { source: sourceHash, origin: "person" },
		});
	};

	// -------------------------------
	// Effects
	//* a field missing from the store is added to it, and read back once it's there
	createEffect(
		() =>
			holdsData() && fieldData() === undefined
				? {
						brickIndex: fieldRenderState.brickIndex(),
						fieldConfig: props.fieldConfig as CollectionDataFieldConfig,
						ref: props.groupRef,
						repeaterKey: props.repeaterKey,
						locales: fieldRenderState.contentLocales(),
					}
				: undefined,
		(params) => {
			if (params) brickStore.get.addField(params);
		},
	);

	// -------------------------------
	// Render
	return (
		<Show when={access() !== "hidden" && conditionVisible()}>
			<FieldAccessProvider access={access}>
				<FieldTranslationProvider
					state={translationState}
					markChecked={
						access() === "editable" && !brickStore.get.locked
							? markTranslationChecked
							: undefined
					}
				>
					<div
						data-preview-focus-field={
							previewFieldId() === undefined ? undefined : ""
						}
						id={previewFieldId()}
						data-field-block={isBlock() ? "" : undefined}
						class={classNames("w-full relative", widthClass(), {
							"my-1 border-y border-border py-4 first:mt-0 first:border-t-0 first:pt-0 last:mb-0 last:border-b-0 last:pb-0 [[data-field-block]+&]:mt-0 [[data-field-block]+&]:border-t-0 [[data-field-block]+&]:pt-1":
								isBlock(),
							hidden:
								!activeTab() ||
								(fieldConfig().type !== "tab" &&
									// @ts-expect-error
									fieldConfig()?.ui?.hidden === true),
						})}
					>
						<div class="w-full h-full">
							<FieldSlots slot="field.before" config={slotField()} />
							<FieldSlots
								slot="field.input"
								config={slotField()}
								markers={{
									localized: isLocalized() === true,
									altLocaleError: altLocaleError(),
									fieldColumnIsMissing: fieldColumnIsMissing(),
								}}
							>
								<Switch>
									<Match when={fieldConfig().type === "tab"}>
										<div
											inert={!activeTab()}
											class={classNames(
												"transition-opacity duration-200 ease-in-out grid grid-cols-12 gap-3",
												{
													"visible h-full opacity-100": activeTab(),
													"invisible h-0 overflow-hidden opacity-0":
														!activeTab(),
												},
											)}
										>
											<For
												keyed={false}
												each={
													tabBodyMounted()
														? (
																fieldConfig() as CollectionFieldConfigByType<"tab">
															).fields
														: []
												}
											>
												{(config) => (
													<DynamicField
														fieldConfig={config()}
														fields={props.fields}
														fieldsByKey={props.fieldsByKey}
														activeTab={props.activeTab}
														conditionScopes={props.conditionScopes}
														groupRef={props.groupRef}
														groupPath={props.groupPath}
														repeaterKey={props.repeaterKey}
														repeaterDepth={props.repeaterDepth}
														pathPrefix={props.pathPrefix}
														fieldErrors={props.fieldErrors}
													/>
												)}
											</For>
										</div>
									</Match>
									<Match when={fieldConfig().type === "section"}>
										<SectionField
											renderField={DynamicField}
											fieldConfig={
												fieldConfig() as CollectionFieldConfigByType<"section">
											}
											fields={props.fields}
											fieldsByKey={props.fieldsByKey}
											fieldErrors={props.fieldErrors}
											conditionScopes={props.conditionScopes}
											groupRef={props.groupRef}
											groupPath={props.groupPath}
											repeaterKey={props.repeaterKey}
											repeaterDepth={props.repeaterDepth}
											pathPrefix={props.pathPrefix}
										/>
									</Match>
									<Match when={fieldConfig().type === "collapsible"}>
										<CollapsibleField
											renderField={DynamicField}
											fieldConfig={
												fieldConfig() as CollectionFieldConfigByType<"collapsible">
											}
											fields={props.fields}
											fieldsByKey={props.fieldsByKey}
											fieldErrors={props.fieldErrors}
											conditionScopes={props.conditionScopes}
											groupRef={props.groupRef}
											groupPath={props.groupPath}
											repeaterKey={props.repeaterKey}
											repeaterDepth={props.repeaterDepth}
											pathPrefix={props.pathPrefix}
										/>
									</Match>
									<Match when={fieldConfig().type === "repeater"}>
										<RepeaterField
											renderField={DynamicField}
											fieldConfig={
												fieldConfig() as CollectionFieldConfigByType<"repeater">
											}
											fieldData={fieldData()}
											groupRef={props.groupRef}
											groupPath={props.groupPath}
											parentRepeaterKey={props.repeaterKey}
											repeaterDepth={props.repeaterDepth ?? 0}
											fieldPath={fieldPath()}
											fieldError={fieldError()}
											conditionScopes={props.conditionScopes}
										/>
									</Match>
									<Match when={fieldConfig().type === "text"}>
										<InputField
											type="text"
											state={{
												fieldConfig:
													fieldConfig() as CollectionFieldConfigByType<"text">,
												fieldData: fieldData(),
												groupRef: props.groupRef,
												repeaterKey: props.repeaterKey,
												fieldError: fieldError(),
												altLocaleError: altLocaleError(),
												localized: isLocalized(),
												fieldColumnIsMissing: fieldColumnIsMissing(),
											}}
										/>
									</Match>
									<Match when={fieldConfig().type === "user"}>
										<UserField
											state={{
												fieldConfig:
													fieldConfig() as CollectionFieldConfigByType<"user">,
												fieldData: fieldData(),
												groupRef: props.groupRef,
												repeaterKey: props.repeaterKey,
												fieldError: fieldError(),
												fieldErrors: fieldErrors(),
												altLocaleError: altLocaleError(),
												localized: isLocalized(),
												fieldColumnIsMissing: fieldColumnIsMissing(),
											}}
										/>
									</Match>
									<Match when={fieldConfig().type === "email"}>
										<EmailField
											state={{
												fieldConfig:
													fieldConfig() as CollectionFieldConfigByType<"email">,
												fieldData: fieldData(),
												groupRef: props.groupRef,
												repeaterKey: props.repeaterKey,
												fieldError: fieldError(),
												fieldErrors: fieldErrors(),
												altLocaleError: altLocaleError(),
												localized: isLocalized(),
												fieldColumnIsMissing: fieldColumnIsMissing(),
											}}
										/>
									</Match>
									<Match when={fieldConfig().type === "relation"}>
										<RelationField
											state={{
												fieldConfig:
													fieldConfig() as CollectionFieldConfigByType<"relation">,
												fieldData: fieldData(),
												groupRef: props.groupRef,
												repeaterKey: props.repeaterKey,
												fieldError: fieldError(),
												fieldErrors: fieldErrors(),
												altLocaleError: altLocaleError(),
												localized: isLocalized(),
												fieldColumnIsMissing: fieldColumnIsMissing(),
											}}
										/>
									</Match>
									<Match when={fieldConfig().type === "number"}>
										<InputField
											type="number"
											state={{
												fieldConfig:
													fieldConfig() as CollectionFieldConfigByType<"number">,
												fieldData: fieldData(),
												groupRef: props.groupRef,
												repeaterKey: props.repeaterKey,
												fieldError: fieldError(),
												altLocaleError: altLocaleError(),
												localized: isLocalized(),
												fieldColumnIsMissing: fieldColumnIsMissing(),
											}}
										/>
									</Match>
									<Match when={fieldConfig().type === "range"}>
										<RangeField
											state={{
												fieldConfig:
													fieldConfig() as CollectionFieldConfigByType<"range">,
												fieldData: fieldData(),
												groupRef: props.groupRef,
												repeaterKey: props.repeaterKey,
												fieldError: fieldError(),
												altLocaleError: altLocaleError(),
												localized: isLocalized(),
												fieldColumnIsMissing: fieldColumnIsMissing(),
											}}
										/>
									</Match>
									<Match when={fieldConfig().type === "datetime"}>
										<InputField
											type={
												(
													fieldConfig() as CollectionFieldConfigByType<"datetime">
												).time === false
													? "date"
													: "datetime-local"
											}
											state={{
												fieldConfig:
													fieldConfig() as CollectionFieldConfigByType<"datetime">,
												fieldData: fieldData(),
												groupRef: props.groupRef,
												repeaterKey: props.repeaterKey,
												fieldError: fieldError(),
												altLocaleError: altLocaleError(),
												localized: isLocalized(),
												fieldColumnIsMissing: fieldColumnIsMissing(),
											}}
										/>
									</Match>
									<Match when={fieldConfig().type === "checkbox"}>
										<CheckboxField
											state={{
												fieldConfig:
													fieldConfig() as CollectionFieldConfigByType<"checkbox">,
												fieldData: fieldData(),
												groupRef: props.groupRef,
												repeaterKey: props.repeaterKey,
												fieldError: fieldError(),
												altLocaleError: altLocaleError(),
												localized: isLocalized(),
												fieldColumnIsMissing: fieldColumnIsMissing(),
											}}
										/>
									</Match>
									<Match when={fieldConfig().type === "color"}>
										<ColorField
											state={{
												fieldConfig:
													fieldConfig() as CollectionFieldConfigByType<"color">,
												fieldData: fieldData(),
												groupRef: props.groupRef,
												repeaterKey: props.repeaterKey,
												fieldError: fieldError(),
												altLocaleError: altLocaleError(),
												localized: isLocalized(),
												fieldColumnIsMissing: fieldColumnIsMissing(),
											}}
										/>
									</Match>
									<Match when={fieldConfig().type === "json"}>
										<JsonField
											state={{
												fieldConfig:
													fieldConfig() as CollectionFieldConfigByType<"json">,
												fieldData: fieldData(),
												groupRef: props.groupRef,
												repeaterKey: props.repeaterKey,
												fieldError: fieldError(),
												altLocaleError: altLocaleError(),
												localized: isLocalized(),
												fieldColumnIsMissing: fieldColumnIsMissing(),
											}}
										/>
									</Match>
									<Match when={fieldConfig().type === "code"}>
										<CodeField
											state={{
												fieldConfig:
													fieldConfig() as CollectionFieldConfigByType<"code">,
												fieldData: fieldData(),
												groupRef: props.groupRef,
												repeaterKey: props.repeaterKey,
												fieldError: fieldError(),
												altLocaleError: altLocaleError(),
												localized: isLocalized(),
												fieldColumnIsMissing: fieldColumnIsMissing(),
											}}
										/>
									</Match>
									<Match when={fieldConfig().type === "link"}>
										<LinkField
											state={{
												fieldConfig:
													fieldConfig() as CollectionFieldConfigByType<"link">,
												fieldData: fieldData(),
												groupRef: props.groupRef,
												repeaterKey: props.repeaterKey,
												fieldError: fieldError(),
												altLocaleError: altLocaleError(),
												localized: isLocalized(),
												fieldColumnIsMissing: fieldColumnIsMissing(),
											}}
										/>
									</Match>
									<Match when={fieldConfig().type === "media"}>
										<MediaField
											state={{
												fieldConfig:
													fieldConfig() as CollectionFieldConfigByType<"media">,
												fieldData: fieldData(),
												groupRef: props.groupRef,
												repeaterKey: props.repeaterKey,
												fieldError: fieldError(),
												fieldErrors: fieldErrors(),
												altLocaleError: altLocaleError(),
												localized: isLocalized(),
												fieldColumnIsMissing: fieldColumnIsMissing(),
											}}
										/>
									</Match>
									<Match when={fieldConfig().type === "select"}>
										<SelectField
											state={{
												fieldConfig:
													fieldConfig() as CollectionFieldConfigByType<"select">,
												fieldData: fieldData(),
												groupRef: props.groupRef,
												repeaterKey: props.repeaterKey,
												fieldError: fieldError(),
												altLocaleError: altLocaleError(),
												localized: isLocalized(),
												fieldColumnIsMissing: fieldColumnIsMissing(),
											}}
										/>
									</Match>
									<Match when={fieldConfig().type === "textarea"}>
										<TextareaField
											state={{
												fieldConfig:
													fieldConfig() as CollectionFieldConfigByType<"textarea">,
												fieldData: fieldData(),
												groupRef: props.groupRef,
												repeaterKey: props.repeaterKey,
												fieldError: fieldError(),
												altLocaleError: altLocaleError(),
												localized: isLocalized(),
												fieldColumnIsMissing: fieldColumnIsMissing(),
											}}
										/>
									</Match>
									<Match when={fieldConfig().type === "rich-text"}>
										<RichTextField
											state={{
												fieldConfig:
													fieldConfig() as CollectionFieldConfigByType<"rich-text">,
												fieldData: fieldData(),
												groupRef: props.groupRef,
												repeaterKey: props.repeaterKey,
												fieldErrors: fieldErrors(),
												altLocaleError: altLocaleError(),
												localized: isLocalized(),
												fieldColumnIsMissing: fieldColumnIsMissing(),
											}}
										/>
									</Match>
								</Switch>
							</FieldSlots>
							<FieldSlots slot="field.after" config={slotField()} />
						</div>
					</div>
				</FieldTranslationProvider>
			</FieldAccessProvider>
		</Show>
	);
};
