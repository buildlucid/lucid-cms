import type z from "zod";
import collections from "../../../../libs/collection/collections.js";
import type FieldSet from "../../../../libs/collection/definitions/fields/index.js";
import getContentAccess from "../../../../libs/collection/field-access/get-content-access.js";
import type {
	FieldAccess,
	FieldAccessActor,
} from "../../../../libs/collection/field-access/types.js";
import { collectionsFormatter } from "../../../../libs/formatters/index.js";
import { copy } from "../../../../libs/i18n/index.js";
import { paginate } from "../../../../libs/tools/pagination.js";
import { fieldConfigSchema } from "../../../../schemas/collection-fields.js";
import type { ServiceFn } from "../../../../utils/services/types.js";
import type {
	entrySchema,
	fieldOwnerSchema,
	inputSchema,
	outputSchema,
} from "./schema.js";

type Entry = z.output<typeof entrySchema>;

/** Maps field guidance by keys unique within a collection or brick. */
const getFieldInstructions = (builder: FieldSet) =>
	new Map(
		builder.flatFields.flatMap((field) =>
			"ai" in field && field.ai ? [[field.key, field.ai.instructions]] : [],
		),
	);

/** Describes one readable collection with paginated field trees, excluding fields and bricks the reader can't see. */
const describeCollection: ServiceFn<
	[
		{
			input: z.output<typeof inputSchema>;
			allowedCollectionKeys: string[];
			/** Whose field permissions apply, with external integrations seeing every field their scopes allow. */
			reader?: FieldAccessActor;
		},
	],
	{ output: z.output<typeof outputSchema> }
> = async (context, props) => {
	const collectionsRes = await collections.getAll(context, {});
	if (collectionsRes.error) return collectionsRes;

	const canRead = (key: string) => props.allowedCollectionKeys.includes(key);

	const readable = collectionsRes.data.filter((collection) =>
		canRead(collection.key),
	);
	const selected = readable.find(
		(collection) => collection.key === props.input.collectionKey,
	);
	if (!selected) {
		return {
			error: {
				type: "basic",
				message: copy("server:core.collections.not.found.message"),
				status: 404,
			},
			data: undefined,
		};
	}

	const formatted = collectionsFormatter.formatSingle({
		collection: selected,
		allCollections: readable,
		queueSupportsDelayedDelivery: context.queue.support.delayedDelivery,
		adminTranslations: context.translate.adminBundle(),
		localization: context.config.localization,
		include: { bricks: true, fields: true },
		reader: props.reader,
	});

	const access = getContentAccess(selected, props.reader);

	const entries: Entry[] = formatted.publishing.environments.map(
		(environment) => ({
			kind: "environment",
			key: environment.key,
			label: context.translate(environment.label) ?? environment.key,
			requires: environment.requires,
		}),
	);

	const addFields = (
		fields: unknown[],
		owner: z.output<typeof fieldOwnerSchema>,
		brickKey: string | null,
		instructions: ReadonlyMap<string, string>,
		fieldAccess: ReadonlyMap<string, FieldAccess>,
		parentPath: string[] = [],
	) => {
		for (const field of fieldConfigSchema.array().parse(fields)) {
			const level = fieldAccess.get(field.key) ?? "editable";

			//* tabs and inline groups only arrange the editor, so paths match the values lucid_documents_get returns
			if (
				Array.isArray(field.fields) &&
				(field.type === "tab" || field.output === "inline")
			) {
				addFields(
					field.fields,
					owner,
					brickKey,
					instructions,
					fieldAccess,
					parentPath,
				);
				continue;
			}

			const path = [...parentPath, field.key];
			const fieldInstructions = instructions.get(field.key);
			const relationCollections = [field.collection ?? []]
				.flat()
				.filter(canRead);

			entries.push({
				kind: "field",
				owner,
				brickKey,
				path,
				type: field.type,
				label: context.translate(field.details.label) ?? field.key,
				description: context.translate(field.details.description) ?? null,
				...(fieldInstructions && { instructions: fieldInstructions }),
				localized: field.localized === true,
				...(level === "locked" && { readOnly: true as const }),
				// Omit unset constraints; undefined values are not valid tool output.
				constraints: {
					...(field.validation?.required != null && {
						required: field.validation.required,
					}),
					...(field.min != null && { min: field.min }),
					...(field.max != null && { max: field.max }),
					...(field.step != null && { step: field.step }),
					...(field.validation?.minGroups != null && {
						minGroups: field.validation.minGroups,
					}),
					...(field.validation?.maxGroups != null && {
						maxGroups: field.validation.maxGroups,
					}),
					...(field.validation?.type != null && {
						mediaType: field.validation.type,
					}),
					...(field.validation?.extensions != null && {
						extensions: field.validation.extensions,
					}),
				},
				relationCollections,
				...(field.multiple != null && { multiple: field.multiple }),
				optionCount: field.options?.length ?? 0,
			});

			for (const option of field.options ?? []) {
				entries.push({
					kind: "option",
					owner,
					brickKey,
					fieldPath: path,
					value: option.value,
					label: context.translate(option.label) ?? option.value,
				});
			}
			if (Array.isArray(field.fields)) {
				addFields(
					field.fields,
					owner,
					brickKey,
					instructions,
					fieldAccess,
					path,
				);
			}
		}
	};

	addFields(
		formatted.fields,
		"document",
		null,
		getFieldInstructions(selected),
		access.fields,
	);
	const brickBuilders = new Map(
		selected.brickInstances.map((brick) => [brick.key, brick]),
	);
	for (const [brickType, bricks] of [
		["fixed", formatted.fixedBricks],
		["builder", formatted.builderBricks],
		["embedded", formatted.embeddedBricks],
	] as const) {
		for (const brick of bricks) {
			const brickAccess = access.bricks.get(brick.key);

			const builder = brickBuilders.get(brick.key);
			const brickInstructions = builder?.config.ai?.instructions;
			entries.push({
				kind: "brick",
				type: brickType,
				key: brick.key,
				label: context.translate(brick.details.label) ?? brick.key,
				description: context.translate(brick.details.description) ?? null,
				...(brickInstructions && { instructions: brickInstructions }),
				...(brickAccess?.access === "locked" && { readOnly: true as const }),
			});
			addFields(
				brick.fields,
				brickType,
				brick.key,
				builder ? getFieldInstructions(builder) : new Map(),
				brickAccess?.fields ?? new Map(),
			);
		}
	}

	return {
		error: undefined,
		data: {
			output: {
				...paginate(entries, props.input.page, props.input.perPage),
				meta: {
					collection: {
						key: formatted.key,
						mode: formatted.mode,
						label:
							context.translate(formatted.details.labels.plural) ??
							formatted.key,
						description:
							context.translate(formatted.details.description ?? undefined) ??
							null,
						...(selected.config.ai && {
							instructions: selected.config.ai.instructions,
						}),
						routing: formatted.routing
							? {
									field: formatted.routing.field,
									valueMeaning:
										"Complete public URL path, including parent segments, rather than just the final slug",
								}
							: null,
						localization: formatted.localized,
						publishing: {
							environmentCount: formatted.publishing.environments.length,
							review: {
								create: selected.getData.publishing.review?.create ?? false,
								update: selected.getData.publishing.review?.update ?? false,
								delete: selected.getData.publishing.review?.delete ?? false,
								publish: selected.getData.publishing.review?.publish ?? [],
								unpublish: selected.getData.publishing.review?.unpublish ?? [],
							},
						},
					},
				},
			},
		},
	};
};

export default describeCollection;
