import type { ServiceResponse } from "../../../../../exports/types.js";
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
import { repeaterFieldConfig } from "./config.js";

class RepeaterCustomField extends CustomField<"repeater"> {
	type = repeaterFieldConfig.type;
	config;
	key;
	props;
	protected override get sharedValidationFlags() {
		return {
			skipValidation: false,
			skipRequiredValidation: true,
			skipSchemaValidation: true,
		} as const;
	}
	constructor(key: string, props?: FieldOptions<"repeater">) {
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
			},
			permissions: this.props?.permissions,
			ui: {
				disabled: this.props?.ui?.disabled,
				condition: this.props?.ui?.condition,
				width: this.props?.ui?.width,
			},
			fields: [],
			validation: this.props?.validation,
			ai: this.props?.ai,
		} satisfies FieldConfig<"repeater">;
	}
	getSchemaDefinition(
		_props: GetSchemaDefinitionProps,
	): Awaited<ServiceResponse<SchemaDefinition>> {
		return {
			data: {
				columns: [],
			},
			error: undefined,
		};
	}
	formatResponseValue() {
		return null satisfies FieldResponse<"repeater">["value"];
	}
	uniqueValidation(
		value: unknown,
		_refData?: unknown,
		options?: { allowIncomplete?: boolean },
	) {
		if (
			Array.isArray(value) &&
			typeof this.config.validation?.maxGroups === "number"
		) {
			if (value.length > this.config.validation?.maxGroups) {
				return {
					valid: false,
					message: copy(
						"server:core.fields.repeater.validation.max.groups.exceeded",
						{
							data: {
								groups: this.config.validation.maxGroups,
							},
						},
					),
				};
			}
		}

		if (
			!options?.allowIncomplete &&
			Array.isArray(value) &&
			typeof this.config.validation?.minGroups === "number"
		) {
			if (this.config.validation?.minGroups > value.length) {
				return {
					valid: false,
					message: copy(
						"server:core.fields.repeater.validation.groups.exceeded.min",
						{
							data: {
								groups: this.config.validation.minGroups,
							},
						},
					),
				};
			}
		}

		return { valid: true };
	}
}

export default RepeaterCustomField;
