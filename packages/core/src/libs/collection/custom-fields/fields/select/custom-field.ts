import z from "zod";
import type { ServiceResponse } from "../../../../../exports/types.js";
import deepMerge from "../../../../../utils/helpers/deep-merge.js";
import { copy } from "../../../../i18n/index.js";
import CustomField from "../../custom-field.js";
import type {
	FieldConfig,
	FieldOptions,
	FieldResponse,
	GetSchemaDefinitionProps,
	SchemaDefinition,
} from "../../types.js";
import keyToTitle from "../../utils/key-to-title.js";
import validateValueSchema from "../../utils/validate-value-schema.js";
import { selectFieldConfig } from "./config.js";

class SelectCustomField extends CustomField<"select"> {
	type = selectFieldConfig.type;
	config;
	key;
	props;
	constructor(key: string, props?: FieldOptions<"select">) {
		super();
		this.key = key;
		this.props = props;
		this.config = {
			key: this.key,
			type: this.type,
			details: {
				label:
					this.props?.details?.label ??
					copy(`admin:fields.${this.type}.${this.key}.label`, {
						defaultMessage: keyToTitle(this.key),
					}),
				description: this.props?.details?.description,
				placeholder: this.props?.details?.placeholder,
			},
			options: this.props?.options ?? [],
			localized: this.props?.localized ?? false,
			default: this.props?.default ?? "",
			index: this.props?.index,
			permissions: this.props?.permissions,
			ui: {
				hidden: this.props?.ui?.hidden,
				disabled: this.props?.ui?.disabled,
				condition: this.props?.ui?.condition,
				width: this.props?.ui?.width,
			},
			validation: this.props?.validation,
			ai: this.props?.ai,
		} satisfies FieldConfig<"select">;
	}
	get errors() {
		return deepMerge(super.errors, {
			required: {
				message: copy("server:core.fields.select.validation.required"),
			},
		});
	}
	override normalizeInputValue(value: unknown) {
		return typeof value === "string" ? value.trim() : value;
	}
	getSchemaDefinition(
		props: GetSchemaDefinitionProps,
	): Awaited<ServiceResponse<SchemaDefinition>> {
		return {
			data: {
				columns: [
					{
						name: this.key,
						type: props.db.getDataType("text"),
						nullable: true,
					},
				],
			},
			error: undefined,
		};
	}
	formatResponseValue(value?: string | null) {
		return (value ??
			this.config.default ??
			null) satisfies FieldResponse<"select">["value"];
	}
	uniqueValidation(value: unknown) {
		const valueSchema = z.string();

		const valueValidate = validateValueSchema(value, valueSchema);
		if (!valueValidate.valid) return valueValidate;

		if (this.config.options) {
			const optionValues = this.config.options.map((option) => option.value);
			if (!optionValues.includes(value as string)) {
				return {
					valid: false,
					message: copy("server:core.fields.select.validation.option.invalid"),
				};
			}
		}

		return { valid: true };
	}
}

export default SelectCustomField;
