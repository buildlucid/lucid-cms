import z from "zod";
import { ResourceSourcesSchema } from "../resources/schema.js";
import isStandardSchema from "../standard-schema/is-standard-schema.js";
import type { LucidPluginDefinition } from "./types.js";

const callback = <Callback>() =>
	z.custom<Callback>((value) => typeof value === "function");

/** An npm package name, or a lowercase project key using the same characters. */
const packageNameSchema = z
	.string()
	.trim()
	.regex(
		/^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/,
		'Use the package name, such as "@acme/lucid-seo", or lowercase letters, numbers, ".", "_" and "-".',
	);

export const PluginDefinitionSchema: z.ZodType<LucidPluginDefinition> =
	z.strictObject({
		// Keys appear in folder and URL paths, such as `.lucid/plugins/<key>`.
		key: packageNameSchema,
		package: z
			.strictObject({
				name: packageNameSchema,
				version: z.string().trim().min(1),
			})
			.optional(),
		sources: ResourceSourcesSchema.optional(),
		defaults: z
			.custom<LucidPluginDefinition["defaults"]>(
				(value) =>
					typeof value === "function" ||
					(!!value && typeof value === "object" && !Array.isArray(value)),
			)
			.optional(),
		configure:
			callback<NonNullable<LucidPluginDefinition["configure"]>>().optional(),
		checkCompatibility:
			callback<
				NonNullable<LucidPluginDefinition["checkCompatibility"]>
			>().optional(),
		toolkit: z
			.custom<LucidPluginDefinition["toolkit"]>(
				(value) =>
					!!value &&
					typeof value === "object" &&
					"create" in value &&
					typeof value.create === "function",
			)
			.optional(),
		hookEvents: z
			.custom<LucidPluginDefinition["hookEvents"]>(
				(value) =>
					!!value &&
					typeof value === "object" &&
					"type" in value &&
					value.type === "hook-events-definition",
			)
			.optional(),
		tasks: z
			.record(
				z.string(),
				z.custom<NonNullable<LucidPluginDefinition["tasks"]>[string]>(
					(value) =>
						!!value &&
						typeof value === "object" &&
						"input" in value &&
						isStandardSchema(value.input) &&
						"run" in value &&
						typeof value.run === "function",
				),
			)
			.optional(),
		cli: z
			.strictObject({
				module: z.string().trim().min(1),
				options: z.unknown().optional(),
			})
			.optional(),
		hooks: z
			.strictObject({
				init: callback<
					NonNullable<LucidPluginDefinition["hooks"]>["init"]
				>().optional(),
				runtime:
					callback<
						NonNullable<LucidPluginDefinition["hooks"]>["runtime"]
					>().optional(),
			})
			.optional(),
	});
