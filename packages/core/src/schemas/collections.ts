import z from "zod";
import { resolvedAdminCopySchema } from "../libs/i18n/index.js";
import type { ControllerSchema } from "../types/schema.js";
import { brickConfigSchema } from "./collection-bricks.js";
import { fieldConfigSchema } from "./collection-fields.js";

const migrationStatusSchema = z.object({
	requiresMigration: z.boolean().meta({
		description: "Whether the collection requires a database migration",
		example: false,
	}),
	missingColumns: z.record(z.string(), z.array(z.string())).meta({
		description: "Columns that are missing from the database",
		example: {
			"document-fields": ["title"],
		},
	}),
	hiddenFields: z.record(z.string(), z.array(z.string())).meta({
		description: "Fields that are hidden from the collection",
		example: {
			banner: ["heading"],
		},
	}),
});

const collectionResponseSchema = z.object({
	key: z.string().meta({
		description: "The collection key",
		example: "page",
	}),
	mode: z.enum(["single", "multiple"]).meta({
		description:
			"Whether the collection has one document or multiple documents",
		example: "multiple",
	}),
	routing: z
		.object({
			field: z.string(),
		})
		.nullable()
		.meta({
			description:
				"The top-level field containing each document's complete public path",
			example: { field: "path" },
		}),
	group: z
		.object({
			key: z.string().meta({
				description: "The collection group key",
				example: "content",
			}),
			label: resolvedAdminCopySchema.nullable().meta({
				description: "Display name for the collection group",
				example: {
					type: "lucid.copy",
					scope: "admin",
					key: "collections.groups.content.name",
					defaultMessage: "Content",
				},
			}),
			order: z.number().nullable().meta({
				description: "Optional order value for sorting collection groups",
				example: 10,
			}),
		})
		.nullable()
		.meta({
			description: "Admin navigation group metadata for the collection",
		}),
	documentId: z
		.number()
		.nullable()
		.meta({
			description:
				'The document ID if the collection is mode "single" and had one created',
			example: 1,
		})
		.optional(),
	details: z.object({
		labels: z.object({
			singular: resolvedAdminCopySchema.meta({
				description: "Singular display name for items in the collection",
				example: {
					type: "lucid.copy",
					scope: "admin",
					key: "collections.page.singularName",
					defaultMessage: "Page",
				},
			}),
			plural: resolvedAdminCopySchema.meta({
				description: "Display name for the collection",
				example: {
					type: "lucid.copy",
					scope: "admin",
					key: "collections.page.name",
					defaultMessage: "Pages",
				},
			}),
			addBrick: resolvedAdminCopySchema.nullable().meta({
				description:
					"What the builder's add button says, or null for the default",
				example: null,
			}),
		}),
		description: resolvedAdminCopySchema.nullable().meta({
			description: "Description text for the collection",
			example: {
				type: "lucid.copy",
				scope: "admin",
				key: "collections.page.summary",
				defaultMessage: "Manage the pages and content on your website.",
			},
		}),
	}),
	localized: z
		.union([
			z.literal(false),
			z.object({
				locales: z.array(z.string()).meta({
					description: "Locale codes supported by this collection",
					example: ["en", "fr"],
				}),
				defaultLocale: z.string().meta({
					description: "The default content locale for this collection",
					example: "en",
				}),
			}),
		])
		.meta({
			description:
				"The collection's resolved localization settings, or false when localization is disabled",
		}),
	revisions: z.object({
		enabled: z.boolean(),
		retentionDays: z.union([z.number(), z.literal(false)]).meta({
			description:
				"Number of days to retain unprotected revisions, or false to retain indefinitely",
			example: 30,
		}),
	}),
	autoSave: z.boolean().meta({
		description: "Whether the collection supports auto-save",
		example: true,
	}),
	orderable: z.boolean().meta({
		description: "Whether documents in the collection support manual ordering",
		example: false,
	}),
	locked: z.boolean().meta({
		description: "Whether the collection structure is locked from editing",
		example: false,
	}),
	actions: z.object({
		create: z.boolean().meta({
			description:
				"Whether people can add documents. When false, only code acting as the system does",
			example: true,
		}),
	}),
	listing: z.array(z.string()).meta({
		description: "Field keys included in the document listing columns",
		example: ["pageTitle", "author", "path", "slug"],
	}),
	labelFields: z.array(z.string()).meta({
		description:
			"Field keys used, in order, to build the main document display label",
		example: ["pageTitle", "slug"],
	}),
	preview: z
		.object({
			mode: z.enum(["site", "illustration"]).meta({
				description:
					"Whether the preview is the document's page on the website, or an illustration of its content",
				example: "site",
			}),
			breakpoints: z.array(
				z.object({
					key: z.string().meta({
						description: "The preview breakpoint key",
						example: "mobile",
					}),
					label: resolvedAdminCopySchema.meta({
						description: "Display label for the preview breakpoint",
						example: {
							type: "lucid.literal",
							value: "Mobile",
						},
					}),
					width: z.number().int().min(280).max(2560).meta({
						description: "Preview viewport width in pixels",
						example: 390,
					}),
				}),
			),
		})
		.nullable()
		.meta({
			description:
				"Builder preview configuration exposed to the admin interface",
		}),
	capabilities: z.object({
		scheduling: z.boolean().meta({
			description:
				"Whether this collection can create scheduled requests in the current runtime",
			example: false,
		}),
		preview: z.boolean().meta({
			description: "Whether this collection has a page preview URL resolver",
			example: true,
		}),
	}),
	permissions: z.object({
		read: z.string(),
		create: z.string(),
		createRequest: z.string(),
		update: z.string(),
		updateRequest: z.string(),
		delete: z.string(),
		deleteRequest: z.string(),
		restoreRevisions: z.string(),
		publish: z.string(),
		publishRequest: z.string(),
		review: z.string(),
	}),
	migrationStatus: migrationStatusSchema.nullable(),
	get fixedBricks() {
		return z
			.array(brickConfigSchema)
			.meta({
				description:
					"Fixed (non-movable) bricks for all documents in the collection",
				example: [],
			})
			.optional();
	},
	get builderBricks() {
		return z
			.array(brickConfigSchema)
			.meta({
				description:
					"Builder bricks that can be added to documents in the collection",
				example: [],
			})
			.optional();
	},
	get embeddedBricks() {
		return z
			.array(brickConfigSchema)
			.meta({
				description:
					"Bricks that can be embedded inside supported rich-text fields",
				example: [],
			})
			.optional();
	},
	get fields() {
		return z.array(fieldConfigSchema).meta({
			description: "Fields that make up documents in the collection",
			example: [],
		});
	},
	publishing: z.object({
		environments: z.array(
			z.object({
				key: z.string().meta({
					description: "The environment key",
					example: "production",
				}),
				label: resolvedAdminCopySchema.meta({
					description: "Display name for the environment",
					example: {
						type: "lucid.copy",
						scope: "admin",
						key: "collections.page.environments.production.name",
						defaultMessage: "Production",
					},
				}),
				requires: z.array(z.string()).meta({
					description:
						"Environment keys that must already hold the content before it can be published to this environment",
					example: ["staging"],
				}),
				permissions: z.object({
					publish: z.string().meta({
						description: "Permission required to publish to this environment",
						example: "documents:pages:publish",
					}),
					review: z.string().meta({
						description:
							"Permission required to review requests for this environment",
						example: "documents:pages:review",
					}),
				}),
			}),
		),
		review: z
			.object({
				publish: z.array(z.string()).meta({
					description:
						"Environments that can only be published to through an approved request",
				}),
				unpublish: z.array(z.string()).meta({
					description:
						"Environments that can only be unpublished from through an approved request",
				}),
				create: z.boolean().meta({
					description:
						"Whether new documents can only be created through an approved create request",
				}),
				update: z.boolean().meta({
					description:
						"Whether latest can only change through an approved update request",
				}),
				delete: z.boolean().meta({
					description:
						"Whether documents can only be moved to the bin through an approved delete request",
				}),
				selfApproval: z.boolean().meta({
					description:
						"Whether request creators can approve their own requests",
				}),
				approvals: z.number().meta({
					description: "Approvals a request needs before it can be completed",
					example: 1,
				}),
			})
			.optional(),
		workflow: z
			.object({
				initial: z.string(),
				stages: z.array(
					z.object({
						key: z.string(),
						label: resolvedAdminCopySchema,
						color: z.enum(["gray", "red", "yellow", "green", "blue", "purple"]),
						targets: z.array(z.string()).meta({
							description:
								"Targets this stage allows: environments, for direct publishing and requests, or latest, for create and update requests",
						}),
						resetTo: z.string().nullable().meta({
							description:
								"Stage to move back to when content changes while in this stage",
						}),
					}),
				),
			})
			.optional(),
		scheduling: z.boolean().meta({
			description: "Whether the collection has request scheduling enabled",
			example: false,
		}),
	}),
});

export const controllerSchemas = {
	getSingle: {
		body: undefined,
		query: {
			string: undefined,
			formatted: undefined,
		},
		params: z.object({
			key: z.string().meta({
				description: "The collection key",
				example: "page",
			}),
		}),
		response: collectionResponseSchema,
	} satisfies ControllerSchema,
	getAll: {
		body: undefined,
		query: {
			string: undefined,
			formatted: undefined,
		},
		params: undefined,
		response: z.array(collectionResponseSchema),
	} satisfies ControllerSchema,
};
