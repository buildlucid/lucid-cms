import { cookies } from "@lucidcms/cookies";

/**
 * The cookies plugin with its settings collection and consent recording. Gives `plugin:cookies`.
 * Recording is rate limited, so the setup needs a KV store.
 */
export const cookiesPlugin = () => cookies({ recording: true });
