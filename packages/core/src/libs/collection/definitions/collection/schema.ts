import z from "zod";
import constants from "../../../../constants/constants.js";
import { hookSchema } from "../../../config/definition-schemas.js";
import { adminCopyInputSchema } from "../../../i18n/index.js";
import { aiInstructionsSchema } from "../../ai-instructions.js";

const environmentKeySchema = z
	.string()
	.min(1)
	.max(50)
	.regex(/^[a-z0-9-_]+$/, {
		message:
			"Environment key must contain only lowercase letters, numbers, hyphens and underscores",
	});

const reviewEnvironmentsSchema = z.union([
	z.array(environmentKeySchema),
	z.literal(true),
]);

const groupKeySchema = z
	.string()
	.min(1)
	.max(50)
	.regex(/^[a-z0-9-_]+$/, {
		message:
			"Collection group key must contain only lowercase letters, numbers, hyphens and underscores",
	});

const previewBreakpointKeySchema = z
	.string()
	.min(1)
	.max(50)
	.regex(/^[a-z0-9-_]+$/, {
		message:
			"Preview breakpoint key must contain only lowercase letters, numbers, hyphens and underscores",
	});

const versionMapCollectionKeySchema = z
	.string()
	.min(1)
	.max(constants.db.maxBuilderKeyLength)
	.regex(/^[a-z0-9-_]+$/, {
		message:
			"Collection key must contain only lowercase letters, numbers, hyphens and underscores",
	})
	.refine((val) => !val.includes(constants.db.nameSeparator), {
		message: `Collection key cannot contain '${constants.db.nameSeparator}'`,
	});

const collectionLocalizationSchema = z.union([
	z.boolean(),
	z.strictObject({
		locales: z.array(z.string().trim().min(1)).min(1),
		defaultLocale: z.string().trim().min(1).optional(),
	}),
	z.strictObject({
		locales: z.never().optional(),
		defaultLocale: z.string().trim().min(1),
	}),
]);

const CollectionConfigSchema = z
	.strictObject({
		key: z
			.string()
			.min(1)
			.max(constants.db.maxBuilderKeyLength)
			.regex(/^[a-z0-9-_]+$/, {
				message:
					"Collection key must contain only lowercase letters, numbers, hyphens and underscores",
			})
			.refine((val) => !val.includes(constants.db.nameSeparator), {
				message: `Collection key cannot contain '${constants.db.nameSeparator}'`,
			}),
		mode: z.enum(["single", "multiple"]),
		group: z
			.union([
				groupKeySchema,
				z.strictObject({
					key: groupKeySchema,
					label: adminCopyInputSchema.optional(),
					order: z.number().optional(),
				}),
			])
			.optional(),
		details: z.strictObject({
			labels: z.strictObject({
				singular: adminCopyInputSchema,
				plural: adminCopyInputSchema,
				addBrick: adminCopyInputSchema.optional(),
			}),
			description: adminCopyInputSchema.optional(),
		}),
		ai: aiInstructionsSchema.optional(),
		locked: z.boolean().default(constants.collectionBuilder.locked).optional(),
		actions: z.strictObject({ create: z.boolean().optional() }).optional(),
		localized: collectionLocalizationSchema
			.default(constants.collectionBuilder.localized)
			.optional(),
		revisions: z
			.union([
				z.literal(true),
				z.strictObject({
					enabled: z.boolean(),
					retentionDays: z
						.union([z.number().int().positive(), z.literal(false)])
						.optional(),
				}),
			])
			.optional(),
		autoSave: z
			.boolean()
			.default(constants.collectionBuilder.autoSave)
			.optional(),
		orderable: z
			.boolean()
			.default(constants.collectionBuilder.orderable)
			.optional(),
		transfer: z
			.union([
				z.boolean(),
				z.strictObject({
					export: z.boolean().optional(),
					import: z.boolean().optional(),
				}),
			])
			.optional(),
		routing: z.strictObject({ field: z.string().trim().min(1) }).optional(),
		preview: z
			.union([
				z.boolean(),
				z.strictObject({
					enabled: z.boolean().optional(),
					mode: z.enum(["site", "illustration"]).optional(),
					url: z.function().optional(),
					expiresInSeconds: z
						.number()
						.int()
						.positive()
						.max(constants.collectionBuilder.previewMaxExpirationSeconds)
						.optional(),
					breakpoints: z
						.array(
							z.strictObject({
								key: previewBreakpointKeySchema,
								label: adminCopyInputSchema,
								width: z.number().int().min(280).max(2560),
							}),
						)
						.optional(),
				}),
			])
			.optional(),
		hooks: z.array(hookSchema).optional(),
		bricks: z
			.strictObject({
				fixed: z.array(z.unknown()).optional(),
				builder: z.array(z.unknown()).optional(),
				embedded: z.array(z.unknown()).optional(),
			})
			.optional(),
		publishing: z
			.strictObject({
				environments: z
					.array(
						z.strictObject({
							key: environmentKeySchema.refine(
								(val) =>
									!constants.collectionBuilder.protectedEnvironments.includes(
										val,
									),
								{
									message: `Environment key cannot be one of the protected environments: ${constants.collectionBuilder.protectedEnvironments.join(", ")}`,
								},
							),
							label: adminCopyInputSchema,
							requires: z.array(environmentKeySchema).optional(),
							collectionVersions: z
								.record(versionMapCollectionKeySchema, environmentKeySchema)
								.optional(),
						}),
					)
					.optional(),
				review: z
					.strictObject({
						publish: reviewEnvironmentsSchema.optional(),
						unpublish: reviewEnvironmentsSchema.optional(),
						create: z.boolean().default(false).optional(),
						update: z.boolean().default(false).optional(),
						delete: z.boolean().default(false).optional(),
						selfApproval: z
							.boolean()
							.default(constants.collectionBuilder.publishing.selfApproval)
							.optional(),
						approvals: z
							.number()
							.int()
							.min(1)
							.default(constants.collectionBuilder.publishing.approvals)
							.optional(),
					})
					.optional(),
				workflow: z
					.strictObject({
						initial: z
							.string()
							.min(1)
							.max(50)
							.regex(/^[a-z0-9-_]+$/)
							.optional(),
						stages: z
							.array(
								z.strictObject({
									key: z
										.string()
										.min(1)
										.max(50)
										.regex(/^[a-z0-9-_]+$/),
									label: adminCopyInputSchema,
									color: z
										.enum(
											constants.collectionBuilder.publishing.workflow
												.stageColors,
										)
										.optional(),
									targets: z
										.array(
											z
												.string()
												.min(1)
												.max(50)
												.regex(/^[a-z0-9-_]+$/),
										)
										.optional(),
									resetTo: z
										.string()
										.min(1)
										.max(50)
										.regex(/^[a-z0-9-_]+$/)
										.optional(),
								}),
							)
							.min(1),
					})
					.optional(),
				scheduling: z
					.boolean()
					.default(constants.collectionBuilder.scheduling)
					.optional(),
			})
			.optional(),
	})
	.superRefine((data, ctx) => {
		const environmentKeys = new Set(
			data.publishing?.environments?.map((environment) => environment.key) ??
				[],
		);

		for (const [environmentIndex, environment] of (
			data.publishing?.environments ?? []
		).entries()) {
			for (const [requiredIndex, required] of (
				environment.requires ?? []
			).entries()) {
				if (required === environment.key) {
					ctx.addIssue({
						code: "custom",
						path: [
							"publishing",
							"environments",
							environmentIndex,
							"requires",
							requiredIndex,
						],
						message: `Environment "${environment.key}" cannot require itself`,
					});
					continue;
				}

				if (environmentKeys.has(required)) continue;
				ctx.addIssue({
					code: "custom",
					path: [
						"publishing",
						"environments",
						environmentIndex,
						"requires",
						requiredIndex,
					],
					message: `Environment requirement "${required}" must reference a configured environment`,
				});
			}
		}
		const review = data.publishing?.review;
		for (const key of ["publish", "unpublish"] as const) {
			const environments = review?.[key];
			if (environments === undefined || environments === true) continue;
			for (const [environmentIndex, environment] of environments.entries()) {
				if (environmentKeys.has(environment)) continue;
				ctx.addIssue({
					code: "custom",
					path: ["publishing", "review", key, environmentIndex],
					message: `Review ${key} environment "${environment}" must reference a configured environment`,
				});
			}
		}
		for (const key of ["create", "delete"] as const) {
			if (!review?.[key] || data.mode !== "single") continue;
			ctx.addIssue({
				code: "custom",
				path: ["publishing", "review", key],
				message: `Review ${key} is only available for multiple mode collections`,
			});
		}

		const breakpointKeys =
			typeof data.preview === "boolean"
				? []
				: (data.preview?.breakpoints?.map((breakpoint) => breakpoint.key) ??
					[]);
		const duplicateBreakpointKeys = breakpointKeys.filter(
			(key, index) => breakpointKeys.indexOf(key) !== index,
		);
		if (duplicateBreakpointKeys.length > 0) {
			ctx.addIssue({
				code: "custom",
				path: ["preview", "breakpoints"],
				message: `Preview breakpoint keys must be unique: ${Array.from(new Set(duplicateBreakpointKeys)).join(", ")}`,
			});
		}
		const workflow = data.publishing?.workflow;
		if (!workflow) return;

		const stageKeys = workflow.stages.map((stage) => stage.key);
		const duplicateStageKeys = stageKeys.filter(
			(key, index) => stageKeys.indexOf(key) !== index,
		);
		if (duplicateStageKeys.length > 0) {
			ctx.addIssue({
				code: "custom",
				path: ["publishing", "workflow", "stages"],
				message: `Workflow stage keys must be unique: ${Array.from(new Set(duplicateStageKeys)).join(", ")}`,
			});
		}

		if (workflow.initial && !stageKeys.includes(workflow.initial)) {
			ctx.addIssue({
				code: "custom",
				path: ["publishing", "workflow", "initial"],
				message:
					"Workflow initial stage must reference one of the configured stages",
			});
		}

		for (const [stageIndex, stage] of workflow.stages.entries()) {
			for (const [targetIndex, target] of (stage.targets ?? []).entries()) {
				if (target === "latest" || environmentKeys.has(target)) continue;
				ctx.addIssue({
					code: "custom",
					path: [
						"publishing",
						"workflow",
						"stages",
						stageIndex,
						"targets",
						targetIndex,
					],
					message: `Workflow stage target "${target}" must be latest or a configured environment`,
				});
			}

			if (stage.resetTo === undefined) continue;
			if (stage.resetTo === stage.key || !stageKeys.includes(stage.resetTo)) {
				ctx.addIssue({
					code: "custom",
					path: ["publishing", "workflow", "stages", stageIndex, "resetTo"],
					message: `Workflow stage "${stage.key}" resetTo must reference another configured stage`,
				});
			}
		}
	});

export default CollectionConfigSchema;
