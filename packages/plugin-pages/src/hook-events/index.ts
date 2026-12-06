import { defineHookEvents } from "@lucidcms/core";
import type { Actor, EffectHookEvent } from "@lucidcms/core/types";

/** Paths were rebuilt for every configured pages collection, inside the rebuild's transaction. */
export type PagesAfterPathsRebuildHookData = {
	collectionKeys: string[];
};

declare module "@lucidcms/core/types" {
	interface PluginHookEvents {
		pages: {
			afterPathsRebuild: EffectHookEvent<
				{
					/** The rebuild runs in a job, so this is always the system. */
					actor: Actor;
				},
				PagesAfterPathsRebuildHookData
			>;
		};
	}
}

/** Hook events projects can subscribe to with `service: "pages"`. */
export default defineHookEvents({
	key: "pages",
	events: { afterPathsRebuild: "effect" },
});
