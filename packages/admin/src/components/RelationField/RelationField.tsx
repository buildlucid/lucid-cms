import type {
	FieldError,
	InternalDocumentField,
	RelationFieldValue,
} from "@types";
import {
	type Component,
	createEffect,
	createMemo,
	createSignal,
} from "solid-js";
import { DocumentSelect } from "@/components/DocumentSelect/DocumentSelect";
import { getCollectionPermission } from "@/constants/permissions";
import { useBrickStore } from "@/hooks/useBrickStore/useBrickStore";
import { useFieldRenderState } from "@/hooks/useFieldRenderState/useFieldRenderState";
import userStore from "@/store/userStore/userStore";
import type { CollectionFieldConfigByType } from "@/types/collection-config";
import brickHelpers from "@/utils/brick-helpers";
import { getChangedItemErrorStartIndex } from "@/utils/field-error-helpers";
import helpers from "@/utils/helpers";

interface RelationFieldProps {
	state: {
		fieldConfig: CollectionFieldConfigByType<"relation">;
		fieldData?: InternalDocumentField;
		groupRef?: string;
		repeaterKey?: string;
		fieldError: FieldError | undefined;
		fieldErrors: FieldError[];
		altLocaleError: boolean;
		localized: boolean;
		fieldColumnIsMissing: boolean;
	};
}

export const RelationField: Component<RelationFieldProps> = (props) => {
	// -------------------------------
	// State & Hooks
	const brickStore = useBrickStore();
	const fieldRenderState = useFieldRenderState();

	// -------------------------------
	// Memos
	const fieldData = createMemo(() => {
		return props.state.fieldData;
	});
	const fieldValue = createMemo(() => {
		return brickHelpers.getFieldValue<RelationFieldValue[]>({
			fieldData: fieldData(),
			fieldConfig: props.state.fieldConfig,
			contentLocale: fieldRenderState.contentLocale(),
		});
	});
	//* follows the stored value, and holds a selection until the store catches up
	const [getValue, setValue] = createSignal(fieldValue);
	const fieldRef = createMemo(() => {
		return brickHelpers.getFieldRefs({
			refs: brickStore.get.refs,
			resource: props.state.fieldConfig.resource,
			fieldValue: fieldValue(),
		});
	});
	const allowedCollectionKeys = createMemo(() =>
		Array.isArray(props.state.fieldConfig.collection)
			? props.state.fieldConfig.collection
			: [props.state.fieldConfig.collection],
	);
	const isMultiple = createMemo(
		() => props.state.fieldConfig.multiple === true,
	);
	const disabled = createMemo(
		() => props.state.fieldConfig.ui?.disabled || brickStore.get.locked,
	);
	const canBrowse = createMemo(() =>
		allowedCollectionKeys().some(
			(key) =>
				userStore.get.hasPermission([getCollectionPermission(key, "read")]).all,
		),
	);

	// -------------------------------
	// Effects
	//* values written without display data, eg. by a field slot, fetch what's missing
	createEffect(
		() => ({
			collectionKey: fieldRenderState.collectionKey(),
			value: fieldValue(),
		}),
		(request) => {
			brickStore.requestRefs({ ...request, resource: "documents" });
		},
	);

	// -------------------------------
	// Render
	return (
		<DocumentSelect
			id={brickHelpers.customFieldId({
				scope: brickStore.idPrefix,
				key: props.state.fieldConfig.key,
				brickIndex: fieldRenderState.brickIndex(),
				groupRef: props.state.groupRef,
			})}
			collectionKeys={allowedCollectionKeys()}
			canBrowse={canBrowse()}
			value={getValue()}
			refs={fieldRef}
			multiple={isMultiple()}
			minItems={props.state.fieldConfig.validation?.minItems}
			maxItems={props.state.fieldConfig.validation?.maxItems}
			onChange={(value, refs) => {
				const currentValue = getValue() ?? fieldValue() ?? [];
				const removedSelection = value.length < currentValue.length;
				const clearFromItemIndex = isMultiple()
					? getChangedItemErrorStartIndex(
							currentValue,
							value,
							(left, right) =>
								left?.id === right?.id &&
								left?.collectionKey === right?.collectionKey,
						)
					: undefined;

				if (refs.length) {
					brickStore.get.addRef({
						resource: props.state.fieldConfig.resource,
						ref: refs,
					});
				}
				if (removedSelection) {
					brickStore.get.clearFieldErrors({
						brickIndex: fieldRenderState.brickIndex(),
						fieldConfig: props.state.fieldConfig,
						key: props.state.fieldConfig.key,
						ref: props.state.groupRef,
						contentLocale: fieldRenderState.contentLocale(),
						clearFromItemIndex,
					});
				}
				brickStore.get.setFieldValue({
					brickIndex: fieldRenderState.brickIndex(),
					fieldConfig: props.state.fieldConfig,
					key: props.state.fieldConfig.key,
					ref: props.state.groupRef,
					repeaterKey: props.state.repeaterKey,
					value: value,
					contentLocale: fieldRenderState.contentLocale(),
					clearFromItemIndex,
				});
				setValue(value);
			}}
			copy={{
				label: helpers.getLocaleValue({
					value: props.state.fieldConfig.details.label,
				}),
				describedBy: helpers.getLocaleValue({
					value: props.state.fieldConfig.details.description,
				}),
			}}
			errors={isMultiple() ? props.state.fieldErrors : props.state.fieldError}
			altLocaleError={props.state.altLocaleError}
			localized={props.state.localized}
			disabled={disabled()}
			required={props.state.fieldConfig.validation?.required || false}
			fieldColumnIsMissing={props.state.fieldColumnIsMissing}
		/>
	);
};
