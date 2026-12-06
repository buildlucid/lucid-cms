import type { Actor } from "../../../libs/permission/actor.js";
import type { CollectionToolOptions } from "../../../libs/permission/readable-collections.js";

export type DocumentWriteToolOptions = CollectionToolOptions & {
	/**
	 * Allows direct writes as the acting principal when collection review is optional, defaulting to false.
	 * @remarks Writes bypassing requests require confirmation unless chat or routine policy disables it.
	 */
	direct?: boolean;
};

export type DocumentWriteToolProps = {
	actor: Actor;
	conversationId: string;
	toolKey: string;
	direct: boolean;
	allowedCollectionKeys: string[];
};
