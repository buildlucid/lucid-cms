import z from "zod";
import constants from "../../../constants/constants.js";
import { adminCopyInputSchema } from "../../i18n/index.js";
import { fieldPermissionsSchema } from "../../permission/schema.js";
import isStandardSchema from "../../standard-schema/is-standard-schema.js";
import type { StandardSchemaV1 } from "../../standard-schema/types.js";
import { aiInstructionsSchema } from "../ai-instructions.js";
import { fieldConditionSchema } from "./conditions/schema.js";
import { validateRangeConfig } from "./fields/range/schema.js";
import { richTextUserVariableFields } from "./fields/rich-text/types.js";

//* field values are stored in `_<key>` columns, and Postgres caps identifiers at 63 bytes. The
//* key format keeps keys ASCII, so this counts bytes too. Longer table and index names that hold a
//* key are shortened with a hash instead
const maxFieldKeyLength =
	constants.db.minTableNameByteLimit -
	constants.db.generatedColumnPrefix.length;

/** Checks each collection and brick field's config when the Lucid config is processed. */
const customFieldSchema = z.object({
	type: z.string(),
	resource: z.enum(["documents", "media", "users", "emails"]).optional(),
	key: z
		.string()
		.max(maxFieldKeyLength)
		.regex(constants.formats.fieldKey.pattern, {
			error: (issue) =>
				`Invalid field key "${issue.input}". ${constants.formats.fieldKey.hint}`,
		}),
	collection: z.union([z.string(), z.array(z.string())]).optional(),
	allowInternal: z.boolean().optional(),
	details: z
		.object({
			label: adminCopyInputSchema.optional(),
			description: adminCopyInputSchema.optional(),
			true: adminCopyInputSchema.optional(),
			false: adminCopyInputSchema.optional(),
		})
		.optional(),
	ai: aiInstructionsSchema.optional(),
	permissions: fieldPermissionsSchema.optional(),
	default: z
		.union([
			z.boolean(),
			z.string(),
			z.number(),
			z.undefined(),
			z.object({}),
			z.array(z.any()),
			z.null(),
		])
		.optional(),
	localized: z.boolean().optional(),
	translate: z.boolean().optional(),
	time: z.boolean().optional(),
	multiple: z.boolean().optional(),
	thumbs: z.union([z.literal(1), z.literal(2)]).optional(),
	min: z.number().optional(),
	max: z.number().optional(),
	step: z.number().positive().optional(),
	index: z.boolean().optional(),
	editor: z
		.object({
			links: z
				.object({
					external: z.boolean().optional(),
					internal: z
						.union([z.boolean(), z.array(z.string().min(1))])
						.optional(),
				})
				.optional(),
			media: z
				.union([
					z.boolean(),
					z.array(
						z.enum([
							"image",
							"video",
							"audio",
							"document",
							"archive",
							"unknown",
						]),
					),
				])
				.optional(),
			documents: z.union([z.boolean(), z.array(z.string().min(1))]).optional(),
			bricks: z.union([z.boolean(), z.array(z.string().min(1))]).optional(),
			variables: z
				.object({
					document: z
						.union([z.boolean(), z.array(z.string().min(1))])
						.optional(),
					user: z.array(z.enum(richTextUserVariableFields)).optional(),
				})
				.optional(),
			appearance: z.enum(["default", "seamless"]).optional(),
			fullscreen: z.boolean().optional(),
		})
		.optional(),
	output: z.enum(["nested", "inline"]).optional(),
	defaultOpen: z.boolean().optional(),
	ui: z
		.object({
			hidden: z.boolean().optional(),
			disabled: z.boolean().optional(),
			condition: fieldConditionSchema.optional(),
			width: z
				.union([
					z.literal(12),
					z.literal(8),
					z.literal(6),
					z.literal(4),
					z.literal(3),
				])
				.optional(),
		})
		.optional(),
	options: z
		.array(
			z.object({
				label: adminCopyInputSchema,
				value: z.string(),
			}),
		)
		.optional(),
	presets: z.array(z.string()).optional(),
	languages: z.array(z.string()).optional(),
	validation: z
		.object({
			schema: z
				.custom<StandardSchemaV1>(isStandardSchema, {
					message:
						"Provide a Standard Schema, such as one from Zod, Valibot or ArkType",
				})
				.optional(),
			required: z.boolean().optional(),
			minItems: z.number().optional(),
			maxItems: z.number().optional(),
			extensions: z.array(z.string()).optional(),
			width: z
				.object({
					min: z.number().optional(),
					max: z.number().optional(),
				})
				.optional(),
			height: z
				.object({
					min: z.number().optional(),
					max: z.number().optional(),
				})
				.optional(),
			maxGroups: z.number().optional(),
			minGroups: z.number().optional(),
		})
		.optional(),
});

const CustomFieldSchema = customFieldSchema.superRefine(validateRangeConfig);

export default CustomFieldSchema;
