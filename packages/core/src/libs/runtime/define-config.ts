import type { LucidConfig } from "../../types/config.js";
import type { StandardSchemaV1 } from "../standard-schema/types.js";
import type { EnvironmentVariables, LucidConfigDefinition } from "./types.js";

/** `defineConfig`'s input. The `env` schema types the `config` callback without generated types. */
type LucidConfigDefinitionInput<TEnv extends StandardSchemaV1 | undefined> =
	Omit<LucidConfigDefinition, "env" | "config"> & {
		/** Validates and parses environment variables before `config` and `db` receive them, with any Standard Schema library. It must validate synchronously. */
		env?: TEnv;
		/** Return project settings using the parsed environment. */
		config: (
			env: TEnv extends StandardSchemaV1
				? StandardSchemaV1.InferOutput<TEnv>
				: EnvironmentVariables,
		) => LucidConfig;
	};

/**
 * Defines the runtime, database and project settings in `lucid.config.*`.
 * Pass an `env` schema from any Standard Schema library to validate environment variables and
 * type the `config(env)` callback. Runtimes that declare variables, such as Cloudflare's secrets,
 * read their names from Zod or Standard JSON Schema, so wrap Valibot schemas with
 * `toStandardJsonSchema()`.
 * Also export the schema as `env`, which types `context.env` in hooks, routes and other files.
 *
 * @example
 * ```ts
 * import { defineConfig } from "@lucidcms/core";
 * import { node } from "@lucidcms/node";
 * import { sqlite } from "@lucidcms/sqlite";
 * import z from "zod";
 *
 * export const env = z.object({
 *   SECRET: z.string().length(64),
 * });
 *
 * export default defineConfig({
 *   runtime: node,
 *   db: sqlite,
 *   env: env,
 *   config: (env) => ({
 *     url: "https://cms.example.com",
 *     secrets: env.SECRET,
 *   }),
 * });
 * ```
 */
const defineConfig = <TEnv extends StandardSchemaV1 | undefined = undefined>(
	definition: LucidConfigDefinitionInput<TEnv>,
): LucidConfigDefinition => {
	return {
		...definition,
		//* Lucid parses the environment with `env` before calling `config`, which the stored definition's wider type can't express
		config: (env) =>
			definition.config(env as Parameters<typeof definition.config>[0]),
	};
};

export default defineConfig;
