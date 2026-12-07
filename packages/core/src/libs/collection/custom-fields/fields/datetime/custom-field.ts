import z from "zod";
import type { ServiceResponse } from "../../../../../exports/types.js";
import formatter from "../../../../formatters/helpers.js";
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
import { datetimeFieldConfig } from "./config.js";

class DatetimeCustomField extends CustomField<"datetime"> {
	type = datetimeFieldConfig.type;
	config;
	key;
	props;
	constructor(key: string, props?: FieldOptions<"datetime">) {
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
			localized: this.props?.localized ?? false,
			time: this.props?.time ?? false,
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
		} satisfies FieldConfig<"datetime">;
	}
	getSchemaDefinition(
		props: GetSchemaDefinitionProps,
	): Awaited<ServiceResponse<SchemaDefinition>> {
		return {
			data: {
				columns: [
					{
						name: this.key,
						type: props.db.getDataType("timestamp"),
						nullable: true,
						default:
							this.config.default === "" ? undefined : this.config.default,
					},
				],
			},
			error: undefined,
		};
	}
	/** Databases return timestamps in their own formats, so a stored value is read as a UTC ISO string on all of them. */
	formatResponseValue(value?: string | Date | null) {
		return (formatter.formatDate(value) ??
			this.config.default ??
			null) satisfies FieldResponse<"datetime">["value"];
	}
	override normalizeInputValue(value: unknown) {
		if (typeof value !== "string") return value;

		const normalizedValue = value.trim();
		return normalizedValue === "" ? null : normalizedValue;
	}
	uniqueValidation(value: unknown) {
		const valueSchema = z.union([z.string(), z.number(), z.date()]);

		const valueValidate = validateValueSchema(value, valueSchema);
		if (!valueValidate.valid) return valueValidate;

		const date = new Date(value as string | number | Date);
		if (Number.isNaN(date.getTime())) {
			return {
				valid: false,
				message: copy("server:core.fields.date.validation.invalid"),
			};
		}

		return {
			valid: true,
		};
	}
}

export default DatetimeCustomField;
