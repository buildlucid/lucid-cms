import type { ServiceResponse } from "../../../../../exports/types.js";
import { copy } from "../../../../i18n/index.js";
import CustomField from "../../custom-field.js";
import type {
	FieldConfig,
	FieldOptions,
	FieldResponse,
	SchemaDefinition,
} from "../../types.js";
import keyToTitle from "../../utils/key-to-title.js";
import { collapsibleFieldConfig } from "./config.js";

class CollapsibleCustomField extends CustomField<"collapsible"> {
	type = collapsibleFieldConfig.type;
	config;
	key: string;
	props?: FieldOptions<"collapsible">;
	protected override get sharedValidationFlags() {
		return {
			skipValidation: true,
			skipRequiredValidation: true,
			skipSchemaValidation: true,
		} as const;
	}
	constructor(key: string, props?: FieldOptions<"collapsible">) {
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
			output: this.props?.output ?? "nested",
			defaultOpen: this.props?.defaultOpen ?? false,
			permissions: this.props?.permissions,
			ui: {
				condition: this.props?.ui?.condition,
				width: this.props?.ui?.width,
			},
			fields: [],
			ai: this.props?.ai,
		} satisfies FieldConfig<"collapsible">;
	}
	getSchemaDefinition(): Awaited<ServiceResponse<SchemaDefinition>> {
		return {
			data: {
				columns: [],
			},
			error: undefined,
		};
	}
	formatResponseValue() {
		return null satisfies FieldResponse<"collapsible">["value"];
	}
	uniqueValidation() {
		return {
			valid: true,
		};
	}
}

export default CollapsibleCustomField;
