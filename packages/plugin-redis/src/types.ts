import type { KvAdapterOptions } from "@lucidcms/core/types";
import type { RedisOptions } from "ioredis";

export interface PluginOptions extends KvAdapterOptions {
	/**
	 * Redis connection configuration.
	 * Can be a connection string (e.g., "redis://localhost:6379") or a RedisOptions object.
	 */
	connection: string | RedisOptions;
	/**
	 * How many keys Redis should scan per iteration when clearing prefixed keys.
	 */
	scanCount?: number;
}
