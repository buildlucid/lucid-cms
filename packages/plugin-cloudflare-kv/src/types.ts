/// <reference types="@cloudflare/workers-types" />
import type { KvAdapterOptions } from "@lucidcms/core/types";

export type PluginOptions = KvAdapterOptions & {
	/**
	 * Cloudflare KV binding name. Defaults to "LUCID_KV".
	 */
	binding?: string;
	/**
	 * The KV namespace's ID, for the binding the Cloudflare runtime generates.
	 */
	namespaceId?: string;
};
