import type { Actor } from "../../../libs/permission/actor.js";

export type RequestToolProps = {
	actor: Actor;
	/** Requests are only in reach when every document is in these collections. */
	allowedCollectionKeys: string[];
};

export type RequestWriteToolProps = RequestToolProps & {
	conversationId: string;
	toolKey: string;
};
