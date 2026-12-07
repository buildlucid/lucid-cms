import type { ResolvedLucidConfig } from "../../types/config.js";
import type { NotificationLevel } from "../../types/response.js";
import type { EmailTemplateInput, EmailTemplateName } from "../email/types.js";
import type { AdminCopyInput, CopyInput } from "../i18n/types.js";
import type { PermissionGrant } from "../permission/has-permission.js";
import type { Permission } from "../permission/types.js";
import type { StandardSchemaV1 } from "../standard-schema/types.js";

/** Groups types in the settings and inbox. Share one object across the types it covers. */
export type NotificationCategory = {
	key: string;
	label: AdminCopyInput;
};

/**
 * Who receives a type. `recipients` means the sender names them on every send.
 * A permission sends to everyone holding it, and admins can swap that for a role list.
 */
export type NotificationAudience = "recipients" | { permission: Permission };

/**
 * Whether someone could ever receive a type, so their email preferences only list the types that
 * apply to them. Audience types also need their permission.
 */
export type NotificationReceivable = (props: {
	user: PermissionGrant;
	config: ResolvedLucidConfig;
}) => boolean;

export type NotificationRender = {
	title: CopyInput;
	body?: CopyInput;
	/** Admin path or HTTPS URL to open. HTTPS URLs open in a new tab. */
	href?: string;
	/** Overrides the type's level for this send. */
	level?: NotificationLevel;
};

/** Built-in email data takes precedence over `email.data`. */
export type NotificationEmailData<Data = Record<string, unknown>> = {
	/** The type's key, eg. `deploys:failed`. */
	type: string;
	/** The data the notification was sent with. */
	data: Data;
	title: string;
	body: string | null;
	actor: string | null;
	level: NotificationLevel;
	link: string | null;
	manageLink: string;
};

/** Templates accepting `NotificationEmailData<Data>` through declared or rest props. */
export type NotificationEmailTemplateName<Data = Record<string, unknown>> = {
	[Name in EmailTemplateName]: NotificationEmailData<Data> extends {
		[
			Key in keyof NotificationEmailData
		]: Key extends keyof EmailTemplateInput<Name>
			? EmailTemplateInput<Name>[Key]
			: never;
	}
		? Name
		: never;
}[EmailTemplateName];

/** Removes Lucid's default data from template props while preserving rest prop index signatures through key remapping. */
type NotificationEmailExtraData<Template extends string> = {
	[
		Key in keyof EmailTemplateInput<Template> as Key extends keyof NotificationEmailData
			? never
			: Key
	]: EmailTemplateInput<Template>[Key];
};

/** Accepts any extra data for Lucid's template, requiring `data` for project props Lucid doesn't supply. */
type NotificationEmailDataOption<Data, Template extends string> = [
	Template,
] extends [never]
	? {
			/** Extra template data merged with the defaults, which win on shared keys. */
			data?(props: { data: Data }): Record<string, unknown>;
		}
	: Record<string, never> extends NotificationEmailExtraData<Template>
		? {
				/** Extra template data merged with the defaults. */
				data?(props: { data: Data }): NotificationEmailExtraData<Template>;
			}
		: {
				/** The template's props that Lucid doesn't send. */
				data(props: { data: Data }): NotificationEmailExtraData<Template>;
			};

/** Notification email options with `Template` inferred from `template` to determine the data type. */
export type NotificationEmail<Data, Template extends string = never> = {
	/** Minutes to wait before emailing. Nobody is emailed about a notification they read or archive in the meantime, or once it is resolved. Defaults to 10. Use 0 for anything people must hear about straight away. */
	delayMinutes?: number;
	/**
	 * Template accepting `NotificationEmailData`, defaulting to Lucid's. A per-type file at
	 * `emails/notifications/<area>/<event>.kiln` overrides it.
	 */
	template?: Template;
} & NotificationEmailDataOption<Data, Template>;

/** Standard Schema for a notification data object. */
export type NotificationDataSchema = StandardSchemaV1<
	Record<string, unknown>,
	Record<string, unknown>
>;

export type DefineNotificationOptions<
	Key extends string,
	Data extends NotificationDataSchema,
	Template extends NotificationEmailTemplateName<
		StandardSchemaV1.InferOutput<Data>
	> = never,
> = {
	/** Unique `area:event` key with the event in the past tense, eg. `shop:order-failed`. */
	key: Key;
	category: NotificationCategory;
	label: AdminCopyInput;
	description?: AdminCopyInput;
	/** Defaults to `info`. */
	level?: NotificationLevel;
	/** Stays in people's to-do list until it is resolved. Defaults to false. */
	actionRequired?: boolean;
	/** Requires in-app delivery while allowing users to disable email, defaulting to false. */
	mandatory?: boolean;
	audience: NotificationAudience;
	/** Hides the type from the email preferences of people who can't receive it. Defaults to everyone. */
	receivable?: NotificationReceivable;
	/** Validates data when sending the notification. */
	data: Data;
	/** Starting settings. Both default to true. */
	defaults?: {
		enabled?: boolean;
		email?: boolean;
	};
	/** Builds the stored title, body and link from the data. Runs when the notification is sent. */
	render: (props: {
		data: StandardSchemaV1.InferOutput<Data>;
	}) => NotificationRender;
	email?: NotificationEmail<StandardSchemaV1.InferOutput<Data>, Template>;
};

export type NotificationDefinition<
	Key extends string = string,
	Data extends NotificationDataSchema = NotificationDataSchema,
> = {
	type: "notification-definition";
	key: Key;
	category: NotificationCategory;
	label: AdminCopyInput;
	description?: AdminCopyInput;
	level: NotificationLevel;
	actionRequired: boolean;
	mandatory: boolean;
	audience: NotificationAudience;
	receivable?: NotificationReceivable;
	data: Data;
	defaults: {
		enabled: boolean;
		email: boolean;
	};
	//* method syntax keeps every data schema assignable to AnyNotificationDefinition
	render(props: {
		data: StandardSchemaV1.InferOutput<Data>;
	}): NotificationRender;
	email: {
		delayMinutes: number;
		template?: string;
		data?(props: {
			data: StandardSchemaV1.InferOutput<Data>;
		}): Record<string, unknown>;
	};
};

/** Any notification definition accepted by Lucid config. */
export type AnyNotificationDefinition = NotificationDefinition<
	string,
	NotificationDataSchema
>;

/** The data a definition accepts on send. */
export type NotificationData<Definition extends AnyNotificationDefinition> =
	StandardSchemaV1.InferInput<Definition["data"]>;

export type NotificationReceipt = {
	/** Null when the type is turned off or nobody is left to tell. */
	id: number | null;
};
