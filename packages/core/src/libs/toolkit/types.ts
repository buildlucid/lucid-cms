import type {
	FilterCondition,
	FilterObject,
} from "../../types/query-params.js";
import type { ServiceContext } from "../../utils/services/types.js";
import type { ToolkitAgent } from "./agent/index.js";
import type { ToolkitAi } from "./ai/index.js";
import type { ToolkitAuth } from "./auth/index.js";
import type { ToolkitCaptcha } from "./captcha/index.js";
import type { ToolkitCollections } from "./collections/index.js";
import type { ToolkitDeploys } from "./deploys/index.js";
import type { ToolkitDocuments } from "./documents/index.js";
import type { ToolkitEmail } from "./email/index.js";
import type { ToolkitJobs } from "./jobs/index.js";
import type { ToolkitLocales } from "./locales/index.js";
import type { ToolkitMedia } from "./media/index.js";
import type { ToolkitNotifications } from "./notifications/index.js";
import type { ToolkitPreviews } from "./previews/index.js";
import type { ToolkitRedirects } from "./redirects/index.js";
import type { ToolkitRequests } from "./requests/index.js";
import type { ToolkitTransfer } from "./transfer/index.js";
import type { ToolkitUsers } from "./users/index.js";

type ToolkitListFilters<TFilters> = {
	[TKey in keyof TFilters]?: FilterCondition<
		Extract<TFilters[TKey], FilterObject>["value"]
	>;
};

/**
 * A list read's filters, keyed as its query's are. A plain value matches for equality and a list
 * of values matches any of them. One filter object must match in full; a list of them matches any.
 *
 * @example
 * ```ts
 * { type: "image", title: { value: "hero", operator: "contains" } }
 * ```
 */
export type ToolkitListFilterInput<TQuery extends { filter?: object }> =
	| ToolkitListFilters<NonNullable<TQuery["filter"]>>
	| Array<ToolkitListFilters<NonNullable<TQuery["filter"]>>>;

/** Lucid service context used by `createToolkit()`. */
export type ToolkitContext = ServiceContext;

/** Core server-side helpers provided by Lucid. */
export type CoreToolkit = {
	/** Helpers for managing references in agent chats. */
	agent: ToolkitAgent;
	/** Generate text and data with the connected Lucid AI account. */
	ai: ToolkitAi;
	/** Helpers for resolving request authentication state. */
	auth: ToolkitAuth;
	/** Helpers for checking captcha tokens in custom form endpoints. */
	captcha: ToolkitCaptcha;
	/** Effective database schemas for custom collection queries. */
	collections: ToolkitCollections;
	/** Run, queue and read the deploys in your config. */
	deploys: ToolkitDeploys;
	/** Document reads, writes and publishing. */
	documents: ToolkitDocuments;
	/** Send external emails and read sent emails. */
	email: ToolkitEmail;
	/** Helpers for enqueueing and canceling durable jobs. */
	jobs: ToolkitJobs;
	/** Helpers for reading enabled locales. */
	locales: ToolkitLocales;
	/** Media and folder reads and writes. */
	media: ToolkitMedia;
	/** Helpers for sending in-app and email notifications. */
	notifications: ToolkitNotifications;
	/** Helpers for resolving and handling previews. */
	previews: ToolkitPreviews;
	/** Look up where a website path redirects to. */
	redirects: ToolkitRedirects;
	/** Helpers for reading, discussing and managing requests. */
	requests: ToolkitRequests;
	/** Helpers for exporting records to portable files and importing them, such as in seeds. */
	transfer: ToolkitTransfer;
	/** Helpers for reading users, such as to fill user fields or choose reviewers. */
	users: ToolkitUsers;
};

/**
 * Toolkit services registered by plugins.
 *
 * Plugins extend this interface through module augmentation to describe their
 * services. A service is only available when its plugin is configured.
 */
// oxlint-disable-next-line typescript/no-empty-object-type -- plugins merge their services into this interface
export interface ToolkitServices {}

/** Core helpers and any configured plugin services bound to a service context. */
export type Toolkit = CoreToolkit & Partial<ToolkitServices>;

/** A named service factory registered by a plugin. */
export type ToolkitDefinitionInput<
	TKey extends string = string,
	TService extends object = object,
> = {
	/** Unique toolkit namespace. Declare the same key in ToolkitServices for typed access. */
	readonly key: TKey;
	/** Create a service synchronously from the current context and core helpers. Async methods on the returned service are supported. */
	readonly create: (props: {
		context: ToolkitContext;
		core: CoreToolkit;
	}) => TService & { then?: never };
};

/** A toolkit extension returned by defineToolkit. */
export type ToolkitDefinition<
	TKey extends string = string,
	TService extends object = object,
> = ToolkitDefinitionInput<TKey, TService> & {
	readonly type: "toolkit-definition";
};

export type * from "./agent/index.js";
export type * from "./agent/references/link/index.js";
export type * from "./agent/references/unlink/index.js";
export type * from "./ai/generate-object/index.js";
export type * from "./ai/generate-text/index.js";
export type * from "./ai/get-availability/index.js";
export type * from "./ai/get-models/index.js";
export type * from "./ai/index.js";
export type * from "./auth/get-status/index.js";
export type * from "./auth/index.js";
export type * from "./captcha/index.js";
export type * from "./captcha/verify/index.js";
export type * from "./collections/get-schema/index.js";
export type * from "./collections/index.js";
export type * from "./deploys/get-single/index.js";
export type * from "./deploys/index.js";
export type * from "./deploys/queue/index.js";
export type * from "./deploys/run/index.js";
export type * from "./documents/create-single/index.js";
export type * from "./documents/delete-multiple/index.js";
export type * from "./documents/delete-single/index.js";
export type * from "./documents/get-editable/index.js";
export type * from "./documents/get-multiple/index.js";
export type * from "./documents/get-single/index.js";
export type * from "./documents/index.js";
export type * from "./documents/notify-change/index.js";
export type * from "./documents/patch-single/index.js";
export type * from "./documents/publish/index.js";
export type * from "./documents/unpublish/index.js";
export type * from "./documents/update-single/index.js";
export type * from "./email/get-multiple/index.js";
export type * from "./email/get-single/index.js";
export type * from "./email/index.js";
export type * from "./email/send/index.js";
export type * from "./jobs/cancel-multiple/index.js";
export type * from "./jobs/cancel-single/index.js";
export type * from "./jobs/enqueue-multiple/index.js";
export type * from "./jobs/enqueue-single/index.js";
export type * from "./jobs/index.js";
export type * from "./locales/get-all/index.js";
export type * from "./locales/index.js";
export type * from "./media/delete-single/index.js";
export type * from "./media/folders/create-single/index.js";
export type * from "./media/folders/get-multiple/index.js";
export type * from "./media/generate-alt-text/index.js";
export type * from "./media/generate-audio/index.js";
export type * from "./media/generate-image/index.js";
export type * from "./media/get-multiple/index.js";
export type * from "./media/get-single/index.js";
export type * from "./media/index.js";
export type * from "./media/notify-change/index.js";
export type * from "./media/replace-file/index.js";
export type * from "./media/request-download/index.js";
export type * from "./media/resolve-url/index.js";
export type * from "./media/stream/index.js";
export type * from "./media/update-single/index.js";
export type * from "./media/upload-file/index.js";
export type * from "./notifications/index.js";
export type * from "./previews/get-state/index.js";
export type * from "./previews/index.js";
export type * from "./previews/resolve/index.js";
export type * from "./redirects/index.js";
export type * from "./redirects/resolve/index.js";
export type * from "./requests/acknowledge/index.js";
export type * from "./requests/approve/index.js";
export type * from "./requests/close/index.js";
export type * from "./requests/comments/create-single/index.js";
export type * from "./requests/comments/delete-single/index.js";
export type * from "./requests/comments/resolve/index.js";
export type * from "./requests/comments/update-single/index.js";
export type * from "./requests/complete/index.js";
export type * from "./requests/create-single/index.js";
export type * from "./requests/documents/add/index.js";
export type * from "./requests/documents/remove/index.js";
export type * from "./requests/documents/set-targets/index.js";
export type * from "./requests/get-multiple/index.js";
export type * from "./requests/get-reviewers/index.js";
export type * from "./requests/get-single/index.js";
export type * from "./requests/index.js";
export type * from "./requests/reopen/index.js";
export type * from "./requests/schedule/index.js";
export type * from "./requests/unapprove/index.js";
export type * from "./requests/update-single/index.js";
export type * from "./transfer/export/index.js";
export type * from "./transfer/import/index.js";
export type * from "./transfer/index.js";
export type * from "./users/get-multiple/index.js";
export type * from "./users/get-single/index.js";
export type * from "./users/index.js";
