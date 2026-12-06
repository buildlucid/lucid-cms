import type { FieldError, InternalDocumentField } from "@types";
import {
	type Component,
	createEffect,
	createMemo,
	createSignal,
} from "solid-js";
import { UserSelect } from "@/components/UserSelect/UserSelect";
import { useBrickStore } from "@/hooks/useBrickStore/useBrickStore";
import { useFieldRenderState } from "@/hooks/useFieldRenderState/useFieldRenderState";
import type { CollectionFieldConfigByType } from "@/types/collection-config";
import brickHelpers from "@/utils/brick-helpers";
import { getChangedItemErrorStartIndex } from "@/utils/field-error-helpers";
import helpers from "@/utils/helpers";

interface UserFieldProps {
	state: {
		fieldConfig: CollectionFieldConfigByType<"user">;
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

export const UserField: Component<UserFieldProps> = (props) => {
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
		return (
			brickHelpers.getFieldValue<number[]>({
				fieldData: fieldData(),
				fieldConfig: props.state.fieldConfig,
				contentLocale: fieldRenderState.contentLocale(),
			}) ?? undefined
		);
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
	const isMultiple = createMemo(
		() => props.state.fieldConfig.multiple === true,
	);
	const disabled = createMemo(
		() => props.state.fieldConfig.ui?.disabled || brickStore.get.locked,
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
			brickStore.requestRefs({ ...request, resource: "users" });
		},
	);

	// -------------------------------
	// Render
	return (
		<UserSelect
			id={brickHelpers.customFieldId({
				scope: brickStore.idPrefix,
				key: props.state.fieldConfig.key,
				brickIndex: fieldRenderState.brickIndex(),
				groupRef: props.state.groupRef,
			})}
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
							(left, right) => left === right,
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
			fieldColumnIsMissing={props.state.fieldColumnIsMissing}
			disabled={disabled()}
			required={props.state.fieldConfig.validation?.required || false}
		/>
	);
};
