import type {
	CollectionDocument,
	CollectionDocumentKey,
	EnvironmentVariables,
} from "../../../../exports/types.js";
import type {
	LucidBrickTableName,
	LucidDocumentTableName,
	LucidVersionTableName,
} from "../../../db/tables/index.js";
import type { CollectionHooks } from "../../../hooks/types.js";
import type { AdminCopyInput, ResolvedAdminCopy } from "../../../i18n/types.js";
import type { AiInstructionsConfig } from "../../ai-instructions.js";
import type { FieldConfig, FieldTypes } from "../../custom-fields/types.js";
import type BrickDefinition from "../brick/index.js";

export type ShowInList = boolean;
export type UseAsLabel = boolean;
export type CollectionListFieldOptions = {
	/** Show this field as a column in the collection listing. */
	showInList?: ShowInList;
};
export type CollectionLabelFieldOptions = CollectionListFieldOptions & {
	/** Use this field when displaying a document label. */
	useAsLabel?: UseAsLabel;
};
/** Navigation group key with optional display label and collection order. */
export type CollectionGroupOptions =
	| string
	| {
			/** Stable key used to identify this item. */
			key: string;
			/** Display label for the navigation group. */
			label?: AdminCopyInput;
			/** Collection order within the group. The lowest order also places the group. Unordered collections follow. */
			order?: number;
	  };
export type CollectionGroupConfig = {
	key: string;
	label: ResolvedAdminCopy | null;
	order: number | null;
};

/** Use true for project locales, false to disable localization, or select project locale codes and a default. */
export type CollectionLocalizationConfig =
	| boolean
	| {
			/** Content locale codes enabled for this collection. Each must exist in project config. */
			locales: string[];
			/** Default locale for this collection, chosen from its enabled locales. */
			defaultLocale?: string;
	  }
	| {
			locales?: never;
			/** Override the project default content locale. */
			defaultLocale: string;
	  };

export type CollectionPreviewURLResolverProps<
	TCollectionKey extends string = CollectionDocumentKey,
> = {
	/** The document being previewed. */
	document: CollectionDocument<TCollectionKey>;
	/** Environment values, or null when no environment is available. */
	env: EnvironmentVariables | null;
	/** Content locale requested for this preview. */
	locale: string | null;
	/** Document route path resolved for the requested preview locale. */
	path: string | null;
};

/** Build a preview URL from the document and requested locale. Return null when no preview is available. */
export type CollectionPreviewURLResolver<
	TCollectionKey extends string = CollectionDocumentKey,
> = (
	props: CollectionPreviewURLResolverProps<TCollectionKey>,
) => string | URL | null | Promise<string | URL | null>;

export type CollectionPreviewBreakpointConfig = {
	key: string;
	label: AdminCopyInput;
	/** Viewport width in pixels. */
	width: number;
};

export type CollectionPreviewBreakpoint = {
	key: string;
	label: ResolvedAdminCopy;
	/** Viewport width in pixels. */
	width: number;
};

/**
 * A `site` preview shows the website page. An `illustration` preview shows content using the
 * collection's own presentation.
 */
export type CollectionPreviewMode = "site" | "illustration";

export type CollectionPreviewOptions<
	TCollectionKey extends string = CollectionDocumentKey,
> = {
	/** Whether previews are available for this collection. Defaults to true when preview options are supplied. */
	enabled?: boolean;
	/**
	 * What the preview shows. Defaults to `site`. With `illustration`, the builder leaves out
	 * preview links and the refresh, open and edit controls.
	 */
	mode?: CollectionPreviewMode;
	/**
	 * Builds the website URL used to preview a document. When omitted, Lucid uses
	 * the document route on the same host. Return null if the document cannot be
	 * previewed.
	 */
	url?(
		props: CollectionPreviewURLResolverProps<TCollectionKey>,
	): string | URL | null | Promise<string | URL | null>;
	/** How long generated preview links remain valid, in seconds. Defaults to one hour; the maximum is seven days. */
	expiresInSeconds?: number;
	/** Named viewport widths shown in the builder preview. */
	breakpoints?: CollectionPreviewBreakpointConfig[];
};

export type CollectionPreviewConfig<
	TCollectionKey extends string = CollectionDocumentKey,
> = boolean | CollectionPreviewOptions<TCollectionKey>;

export type PublishingReviewConfig = {
	publish: string[];
	unpublish: string[];
	create: boolean;
	update: boolean;
	delete: boolean;
	selfApproval: boolean;
	approvals: number;
};
export type PublishingWorkflowStageColor =
	| "grey"
	| "red"
	| "yellow"
	| "green"
	| "blue"
	| "purple";

export type PublishingWorkflowStageConfig = {
	key: string;
	label: ResolvedAdminCopy;
	color: PublishingWorkflowStageColor;
	targets: string[];
	resetTo: string | null;
};

export type PublishingWorkflowConfig = {
	initial: string;
	stages: PublishingWorkflowStageConfig[];
};

/** Revision retention settings. Disabling revisions preserves the configured retention value. */
export type CollectionRevisionOptions = {
	/** Whether to keep previous document versions as revisions. */
	enabled: boolean;
	/** Days to keep revisions. Defaults to 30; false keeps them indefinitely. */
	retentionDays?: number | false;
};

/** Optional environments and editorial review rules. */
export type CollectionPublishingOptions = {
	/** Allow scheduled publishing. Defaults to false. */
	scheduling?: boolean;
	/** What needs an approved request before it can happen. */
	review?: {
		/** Environments that can only be published to through an approved request. True covers every environment. */
		publish?: string[] | true;
		/** Environments that can only be unpublished from through an approved request. True covers every environment. Defaults to `publish`. */
		unpublish?: string[] | true;
		/** New documents can only be created through an approved create request. Defaults to false. */
		create?: boolean;
		/** Latest can only change through an approved update request, so saves propose changes instead. Defaults to false. */
		update?: boolean;
		/** Documents can only be moved to the bin through an approved delete request. Defaults to false. */
		delete?: boolean;
		/** Allow the request creator to approve their own request. Defaults to false. */
		selfApproval?: boolean;
		/** Approvals a request needs before it can be completed. Requests use the highest of their collections. Defaults to 1. */
		approvals?: number;
	};
	/** Editorial stages through which documents can move. */
	workflow?: {
		/** Initial stage key. Defaults to the first stage. */
		initial?: string;
		/** Available stages in display order. */
		stages: Array<{
			/** Stable key used to identify this item. */
			key: string;
			label: AdminCopyInput;
			/** Stage badge color. Defaults to grey. */
			color?: PublishingWorkflowStageColor;
			/**
			 * Publishing targets allowed by this stage.
			 * @remarks Environment keys allow direct publishing and requests; "latest" allows create and update requests; targets absent from every stage are ungated.
			 */
			targets?: string[];
			/** Stage to move back to when content changes while in this stage. */
			resetTo?: string;
		}>;
	};
	/** Named versions that editors may publish to. */
	environments?: CollectionEnvironmentOptions[];
};

/** A named version that editors may publish a collection's documents to. */
export type CollectionEnvironmentOptions = {
	/** Unique environment key. */
	key: string;
	/** Environment label shown to editors. */
	label: AdminCopyInput;
	/** Environments that must contain the current content before publishing to this one. */
	requires?: string[];
	/** Versions to read related documents from, keyed by collection, when resolving references from this environment. */
	collectionVersions?: Record<string, string>;
};

/** Authoring options for a collection. `defineCollection` takes them alongside the key and fields. */
export type CollectionOptions<
	TCollectionKey extends string = CollectionDocumentKey,
> = {
	/** Allow one document or a list of documents. */
	mode: "single" | "multiple";
	/** Group the collection in the admin navigation. */
	group?: CollectionGroupOptions;
	/** Labels and help text shown to editors. */
	details: {
		/** Singular and plural names used throughout the admin. */
		labels: {
			singular: AdminCopyInput;
			plural: AdminCopyInput;
			/** What the builder's add button says, when its bricks are something more specific, eg. "Add Field". Defaults to "Add Brick". */
			addBrick?: AdminCopyInput;
		};
		/** Explain what content belongs in this collection. */
		description?: AdminCopyInput;
	};
	/** Guidance for agents writing this collection's documents. */
	ai?: AiInstructionsConfig;
	/** Prevent document changes, including saves and deletions. Defaults to false. */
	locked?: boolean;
	/**
	 * What people, API clients and agents may do with documents. Code acting as the system still can,
	 * such as a plugin that writes the collection's documents itself.
	 */
	actions?: {
		/** Whether they can add documents, directly or through a request. Defaults to true. */
		create?: boolean;
	};
	/** Enable content localization or choose a subset of configured locales. Defaults to false. */
	localized?: CollectionLocalizationConfig;
	/** Keep previous versions. Omission disables revisions; true keeps them for 30 days. Use retentionDays: false to keep them indefinitely. */
	revisions?: true | CollectionRevisionOptions;
	/** Save editor changes automatically. Defaults to false. */
	autoSave?: boolean;
	/** Allow editors to reorder documents. Defaults to false. */
	orderable?: boolean;
	/** Allow exporting and importing documents. `false` turns both off. Defaults to true. */
	transfer?: boolean | { export?: boolean; import?: boolean };
	/** Environments, scheduling, review and workflow settings. */
	publishing?: CollectionPublishingOptions;
	/** Top-level field containing each document's complete public path. */
	routing?: { field: string };
	/** Enable website previews. Omitted or false disables previews; true uses the document route. */
	preview?: CollectionPreviewConfig<TCollectionKey>;
	/** Document lifecycle hooks scoped to this collection. */
	hooks?: CollectionHooks[];
	/** Bricks available in each editing context. */
	bricks?: {
		/** Bricks included in every document in this order. */
		fixed?: Array<BrickDefinition>;
		/** Bricks editors may add and reorder in the document builder. */
		builder?: Array<BrickDefinition>;
		/** Bricks available inside rich-text content. */
		embedded?: Array<BrickDefinition>;
	};
};

export type CollectionData = {
	key: string;
	mode: CollectionOptions["mode"];
	group: CollectionGroupConfig | null;
	details: {
		labels: {
			singular: ResolvedAdminCopy;
			plural: ResolvedAdminCopy;
			addBrick: ResolvedAdminCopy | null;
		};
		description: ResolvedAdminCopy | null;
	};
	locked: boolean;
	actions: { create: boolean };
	revisions: Required<CollectionRevisionOptions>;
	localized: boolean;
	autoSave: boolean;
	orderable: boolean;
	transfer: { export: boolean; import: boolean };
	listing: string[];
	labelFields: string[];
	publishing: {
		scheduling: boolean;
		review?: PublishingReviewConfig;
		workflow?: PublishingWorkflowConfig;
		environments: {
			key: string;
			label: ResolvedAdminCopy;
			requires: string[];
			collectionVersions: Record<string, string>;
		}[];
	};
	routing: {
		field: string;
	} | null;
	preview: {
		mode: CollectionPreviewMode;
		breakpoints: CollectionPreviewBreakpoint[];
	} | null;
};

export type FieldFilters = Array<{
	key: string;
	type: FieldTypes;
}>;

export interface CollectionBrickConfig {
	key: BrickDefinition["key"];
	details: BrickDefinition["config"]["details"];
	thumbnail: BrickDefinition["config"]["thumbnail"];
	permissions: BrickDefinition["config"]["permissions"];
	fields: FieldConfig<FieldTypes>[];
}

export type CollectionTableNames = {
	document: LucidDocumentTableName;
	version: LucidVersionTableName;
	documentFields: LucidBrickTableName;
};
