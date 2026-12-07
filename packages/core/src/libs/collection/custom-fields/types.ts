import type { ColumnDataType } from "kysely";
import type constants from "../../../constants/constants.js";
import type { ErrorCopy, FieldErrorMeta } from "../../../types/errors.js";
import type {
	FilterOperator,
	FilterValue,
} from "../../../types/query-params.js";
import type { RefResource, Refs } from "../../../types/response.js";
import type DatabaseAdapter from "../../db/adapter-base.js";
import type { OnDelete, OnUpdate } from "../../db/types.js";
import type { AdminCopyInput } from "../../i18n/types.js";
import type { FieldPermissions } from "../../permission/types.js";
import type { FieldRefResource, RefTarget } from "../../refs/types.js";
import type { StandardSchemaV1 } from "../../standard-schema/types.js";
import type { AiInstructionsConfig } from "../ai-instructions.js";
import type {
	CollectionSchemaColumn,
	CollectionSchemaIndex,
} from "../schema/types.js";
import type { FieldConditionConfig } from "./conditions/index.js";
import { checkboxFieldConfig } from "./fields/checkbox/config.js";
import type { CheckboxCustomFieldMapItem } from "./fields/checkbox/types.js";
import { codeFieldConfig } from "./fields/code/config.js";
import type { CodeCustomFieldMapItem } from "./fields/code/types.js";
import { collapsibleFieldConfig } from "./fields/collapsible/config.js";
import type { CollapsibleCustomFieldMapItem } from "./fields/collapsible/types.js";
import { colorFieldConfig } from "./fields/color/config.js";
import type { ColorCustomFieldMapItem } from "./fields/color/types.js";
import { datetimeFieldConfig } from "./fields/datetime/config.js";
import type { DatetimeCustomFieldMapItem } from "./fields/datetime/types.js";
import { emailFieldConfig } from "./fields/email/config.js";
import type { EmailCustomFieldMapItem } from "./fields/email/types.js";
import { jsonFieldConfig } from "./fields/json/config.js";
import type { JsonCustomFieldMapItem } from "./fields/json/types.js";
import { linkFieldConfig } from "./fields/link/config.js";
import type { LinkCustomFieldMapItem } from "./fields/link/types.js";
import { mediaFieldConfig } from "./fields/media/config.js";
import type { MediaCustomFieldMapItem } from "./fields/media/types.js";
import { numberFieldConfig } from "./fields/number/config.js";
import type { NumberCustomFieldMapItem } from "./fields/number/types.js";
import { rangeFieldConfig } from "./fields/range/config.js";
import type { RangeCustomFieldMapItem } from "./fields/range/types.js";
import { relationFieldConfig } from "./fields/relation/config.js";
import type { RelationCustomFieldMapItem } from "./fields/relation/types.js";
import { repeaterFieldConfig } from "./fields/repeater/config.js";
import type { RepeaterCustomFieldMapItem } from "./fields/repeater/types.js";
import { richTextFieldConfig } from "./fields/rich-text/config.js";
import type { RichTextCustomFieldMapItem } from "./fields/rich-text/types.js";
import { sectionFieldConfig } from "./fields/section/config.js";
import type { SectionCustomFieldMapItem } from "./fields/section/types.js";
import { selectFieldConfig } from "./fields/select/config.js";
import type { SelectCustomFieldMapItem } from "./fields/select/types.js";
import { tabFieldConfig } from "./fields/tab/config.js";
import type { TabCustomFieldMapItem } from "./fields/tab/types.js";
import { textFieldConfig } from "./fields/text/config.js";
import type { TextCustomFieldMapItem } from "./fields/text/types.js";
import { textareaFieldConfig } from "./fields/textarea/config.js";
import type { TextareaCustomFieldMapItem } from "./fields/textarea/types.js";
import { userFieldConfig } from "./fields/user/config.js";
import type { UserCustomFieldMapItem } from "./fields/user/types.js";

export type * from "./conditions/index.js";
export type * from "./fields/checkbox/types.js";
export type * from "./fields/code/types.js";
export type * from "./fields/collapsible/types.js";
export type * from "./fields/color/types.js";
export type * from "./fields/datetime/types.js";
export type * from "./fields/email/types.js";
export type * from "./fields/json/types.js";
export type * from "./fields/link/types.js";
export type * from "./fields/media/types.js";
export type * from "./fields/number/types.js";
export type * from "./fields/range/types.js";
export type * from "./fields/relation/types.js";
export type * from "./fields/repeater/types.js";
export type * from "./fields/rich-text/types.js";
export type * from "./fields/section/types.js";
export type * from "./fields/select/types.js";
export type * from "./fields/tab/types.js";
export type * from "./fields/text/types.js";
export type * from "./fields/textarea/types.js";
export type * from "./fields/user/types.js";

// -----------------------------------------------
// Field Keys

export const fieldTypes = [
	checkboxFieldConfig.type,
	codeFieldConfig.type,
	collapsibleFieldConfig.type,
	colorFieldConfig.type,
	datetimeFieldConfig.type,
	emailFieldConfig.type,
	relationFieldConfig.type,
	jsonFieldConfig.type,
	linkFieldConfig.type,
	mediaFieldConfig.type,
	numberFieldConfig.type,
	rangeFieldConfig.type,
	repeaterFieldConfig.type,
	sectionFieldConfig.type,
	selectFieldConfig.type,
	tabFieldConfig.type,
	textFieldConfig.type,
	textareaFieldConfig.type,
	userFieldConfig.type,
	richTextFieldConfig.type,
] as const;

export type FieldTypes = (typeof fieldTypes)[number];

// -----------------------------------------------
// Shared field configuration and registry metadata
export type SharedFieldConfig = {
	key: string;
	type: FieldTypes;
	details: {
		label?: AdminCopyInput;
		description?: AdminCopyInput;
	};
	/** Guidance for agents writing this field's value. */
	ai?: AiInstructionsConfig;
	/** Permissions enforced by the server for seeing and changing this field and every field inside it. */
	permissions?: FieldPermissions;
};

export const fieldWidths = [12, 8, 6, 4, 3] as const;

/** Admin layout width on a fixed 12-column grid. */
export type FieldWidth = (typeof fieldWidths)[number];

/** Controls how structural fields shape their children in content responses. */
export type StructuralFieldOutput = "nested" | "inline";

/** Admin presentation settings whose hidden or disabled states do not enforce access; use `permissions` for server restrictions. */
export type FieldUiConfig = {
	/** Hide the input from editors. */
	hidden?: boolean;
	/** Display the input without allowing edits. */
	disabled?: boolean;
	/** Show or hide the field according to other field values. */
	condition?: FieldConditionConfig;
	/** Width on the 12-column editor grid. */
	width?: FieldWidth;
};

/** Required-value and schema checks. */
export type FieldValidation<Value> = {
	/** Require a non-empty value. */
	required?: boolean;
	/** Validates synchronously with a Standard Schema that preserves the value. */
	schema?: StandardSchemaV1<Value, Value>;
};

export type OmitDefault<T> = T extends { default?: unknown }
	? Omit<T, "default">
	: T;

export type FieldDatabaseMode =
	| "column"
	| "ignore"
	| "relation-table"
	| "tree-table";

export type ColumnFieldDatabaseConfig = {
	mode: "column";
};

export type IgnoreFieldDatabaseConfig = {
	mode: "ignore";
};

export type RelationTableFieldDatabaseConfig<T extends string = string> = {
	mode: "relation-table";
	separator: string;
	tableType: `${typeof constants.db.customFieldTablePrefix}${T}`;
};

export type TreeTableFieldDatabaseConfig<T extends string = string> = {
	mode: "tree-table";
	separator: string;
	tableType: `${typeof constants.db.customFieldTablePrefix}${T}`;
};

export type FieldDatabaseConfig<T extends string = string> =
	| ColumnFieldDatabaseConfig
	| IgnoreFieldDatabaseConfig
	| RelationTableFieldDatabaseConfig<T>
	| TreeTableFieldDatabaseConfig;

export type FieldCapabilities = {
	/** Whether documents can be filtered by this field's stored value. */
	filterable: boolean;
	/** Whether documents can be sorted by this field's stored value. */
	sortable: boolean;
	/** Whether this field can provide a document label. */
	canBeLabel: boolean;
	/** Whether this field can be inserted as a rich-text variable. */
	canBeRichTextVariable: boolean;
	/** How the builder's preview edits this field's text where the page shows it: on one line, several, or not at all. */
	inlineText: "line" | "lines" | false;
};

export type FieldStaticConfig<T extends string = string> = {
	type: T;
	resource?: RefResource;
	database: FieldDatabaseConfig<T>;
	capabilities: FieldCapabilities;
};

// -----------------------------------------------
// Custom Field Map
export type CustomFieldMap = {
	tab: TabCustomFieldMapItem;
	section: SectionCustomFieldMapItem;
	collapsible: CollapsibleCustomFieldMapItem;
	text: TextCustomFieldMapItem;
	"rich-text": RichTextCustomFieldMapItem;
	media: MediaCustomFieldMapItem;
	repeater: RepeaterCustomFieldMapItem;
	relation: RelationCustomFieldMapItem;
	number: NumberCustomFieldMapItem;
	range: RangeCustomFieldMapItem;
	checkbox: CheckboxCustomFieldMapItem;
	select: SelectCustomFieldMapItem;
	textarea: TextareaCustomFieldMapItem;
	json: JsonCustomFieldMapItem;
	code: CodeCustomFieldMapItem;
	color: ColorCustomFieldMapItem;
	datetime: DatetimeCustomFieldMapItem;
	email: EmailCustomFieldMapItem;
	link: LinkCustomFieldMapItem;
	user: UserCustomFieldMapItem;
};

// -----------------------------------------------
// Generic Types

/** Field configuration including its key and type. */
export type FieldConfig<T extends FieldTypes> = CustomFieldMap[T]["config"];
/** Options accepted by the matching `field` helper. */
export type FieldOptions<T extends FieldTypes> = CustomFieldMap[T]["props"];
/** Value returned by the matching field type. */
export type FieldResponse<T extends FieldTypes> = CustomFieldMap[T]["response"];

export type FieldValue =
	| CustomFieldMap[FieldTypes]["response"]["value"]
	| undefined;

export type CustomFieldResponseFormatContext = {
	locale: string | null;
	/** The locale empty translations of referenced text, such as a linked document's path, are read in. */
	fallbackLocale?: string | null;
	refs: Refs | null;
};

/** What a content API read gives a field to fill in its value: the references it links to, as the read returns them. */
export type CustomFieldContentFormatContext =
	CustomFieldResponseFormatContext & {
		media: (id: number) => unknown;
		user: (id: number) => unknown;
		email: (id: number) => unknown;
		/** A related document resolved through the read's depth, its ID and collection beyond it, or null for unreadable targets within depth. */
		document: (collectionKey: unknown, id: unknown) => unknown;
		/** The read document's hydrated embedded brick or null, unavailable for related documents. */
		brick: ((ref: unknown) => unknown) | null;
		/** The locale for linked text is the value's locale or collection default, or null for shared values when returning all translations. */
		documentLocale:
			| ((
					collectionKey: unknown,
			  ) => Pick<
					CustomFieldResponseFormatContext,
					"locale" | "fallbackLocale"
			  >)
			| null;
	};

export type ContentFieldTypeGenerationContext<
	T extends FieldTypes = FieldTypes,
> = {
	field: FieldConfig<T>;
};

export type ContentFieldTypeGenerationResult = {
	valueType: string;
	fieldType?: string;
	declarations?: string[];
};

export type ContentFieldTypeGenerator<T extends FieldTypes = FieldTypes> = (
	context: ContentFieldTypeGenerationContext<T>,
) => ContentFieldTypeGenerationResult;

/** Formats raw query filter values so they match a field's persisted column type. */
export type CustomFieldFilterFormatter = (props: {
	value: FilterValue;
	operator?: FilterOperator;
	column: CollectionSchemaColumn;
}) => FilterValue;

/** Extracts embedded-brick refs owned by a custom-field value. */
export type EmbeddedBrickRefExtractor = (value: unknown) => string[];

export type RegisteredFieldDefinition<T extends FieldTypes = FieldTypes> = {
	config: FieldStaticConfig<T>;
	class: abstract new (...args: never[]) => unknown;
	validateInput?: unknown;
	formatFilterValue?: CustomFieldFilterFormatter | null;
	nullifyReferences?: unknown;
	contentTypeGen?: ContentFieldTypeGenerator<T> | null;
	extractEmbeddedBrickRefs?: EmbeddedBrickRefExtractor;
	/** Formats stored values for document tools, defaulting to the stored value. */
	formatToolValue?: CustomFieldToolValueConverter;
	/** Parses document tool inputs into stored values, defaulting to the supplied value. */
	parseToolValue?: CustomFieldToolValueConverter;
	/** The fields a container holds in content values and where they go, left out by fields that hold a value. */
	contentChildren?(config: FieldConfig<T>): ContentChildren;
	/** Leaves out the targets in `validateInput`'s data that `canLink` refuses, so they validate as missing. */
	restrictValidationData?(data: unknown, canLink: CanLinkTarget): unknown;
	/** Rewrites the IDs an authoring value links to, eg. when importing, leaving out links `map` returns null for. */
	mapRefs?(value: unknown, map: FieldRefMapper): unknown;
	/** Removes references to the embedded bricks with these refs, eg. ones an import leaves out. Pairs with `extractEmbeddedBrickRefs`. */
	removeEmbeddedBrickRefs?(value: unknown, refs: ReadonlySet<string>): unknown;
	/** How translation reads and writes the field's text, left out by fields that aren't translated. */
	translation?: FieldTranslation;
};

/** Text a translation is made from: plain text, or rich text as source HTML. */
export type TranslationText = {
	format: "text" | "html";
	text: string;
};

/** Reads a field value's text for translation and builds a translated value from it. */
export type FieldTranslation = {
	/** The text to translate, or null when the value has none. */
	read(value: unknown): TranslationText | null;
	/** Builds a target locale's value from its translated text, the source value and the target's current value. */
	write(text: string, values: { source: unknown; current: unknown }): unknown;
};

/** A record an authoring value links to. Documents also name their collection. */
export type FieldRef =
	| { resource: "documents"; collectionKey: string; id: number }
	| { resource: Exclude<FieldRefResource, "documents">; id: number };

/** Returns the ID to link instead, or null to leave the link out. */
export type FieldRefMapper = (ref: FieldRef) => number | null;

export type CustomFieldToolValueConverter = (value: unknown) => unknown;

/** The fields a container holds in content and authoring values: inline beside it, or nested under its key. */
export type ContentChildren = {
	fields: FieldConfig<FieldTypes>[];
	output: StructuralFieldOutput;
};

export type FieldRelationValidationInput = Record<string, number[]>;

/** A target that validation data links to. `createdBy` is set when the target records who created it. */
export type LinkTarget = RefTarget & { createdBy?: number | null };

/** Whether a save may link a target. */
export type CanLinkTarget = (target: LinkTarget) => boolean;

// -----------------------------------------------
// Validation/Errors
export type CustomFieldErrorItem = {
	/** Show or hide the field according to other field values. */
	condition?: (...args: unknown[]) => boolean;
	message: ErrorCopy;
};
export type CustomFieldValidationError = {
	message: ErrorCopy;
	itemIndex?: number;
	meta?: FieldErrorMeta;
};
export type CustomFieldValidateResponse = {
	valid: boolean;
	message?: ErrorCopy;
	errors?: CustomFieldValidationError[];
};

// -----------------------------------------------
// DB Schema Definitions

export type GetSchemaDefinitionProps = {
	db: DatabaseAdapter;
	tables: {
		document: string;
		version: string;
	};
};

export type ColumnDefinition = {
	name: string;
	type: ColumnDataType;
	nullable?: boolean;
	default?: unknown;
	foreignKey?: {
		table: string;
		column: string;
		onDelete?: OnDelete;
		onUpdate?: OnUpdate;
	};
};

export type SchemaDefinition = {
	columns: ColumnDefinition[];
};

export type GetIndexDefinitionProps = {
	db: DatabaseAdapter;
	table: {
		name: string;
	};
	columns: CollectionSchemaColumn[];
	shouldIndex: boolean;
};

export type IndexDefinition = CollectionSchemaIndex;
