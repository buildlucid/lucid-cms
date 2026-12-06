import type {
	AnyNotificationDefinition,
	NotificationData,
} from "../../notifications/types.js";
import type { Actor } from "../../permission/actor.js";

/** A notification to send. Types with a `recipients` audience need `recipients`. */
export type ToolkitNotificationsSendInput<
	Definition extends AnyNotificationDefinition,
> = {
	type: Definition;
	data: NotificationData<Definition>;
	/** Event identity used to preserve open matches and reopen resolved matches on repeated sends. */
	key?: string;
	/** Change it to tell recipients again, eg. when a threshold climbs. */
	fingerprint?: string;
	recipients?: number[];
	/**
	 * Actor responsible for the event, such as `execution.actor`.
	 * @remarks Excludes user actors from recipients unless an agent acted for them. `agentRunId`
	 * displays the agent as actor and includes its user if eligible.
	 */
	actor: Actor;
};

export type ToolkitNotificationsUpsertInput<
	Definition extends AnyNotificationDefinition,
> = ToolkitNotificationsSendInput<Definition> & {
	key: string;
};

export type ToolkitNotificationsResolveInput<
	Definition extends AnyNotificationDefinition,
> = {
	type: Definition;
	key: string;
	/** Who dealt with it, such as `execution.actor`, or `{ type: "system" }`. */
	actor: Actor;
};
