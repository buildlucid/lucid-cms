import z from "zod";
import type { ControllerSchema } from "../types/schema.js";
import { queryString } from "./helpers/querystring.js";

const settingsResponseSchema = z.object({
	site: z
		.object({
			url: z.url().nullable().meta({
				description:
					"The default locale's website URL, or null when none is configured",
				example: "https://example.com/",
			}),
			locales: z.record(z.string(), z.url()).meta({
				description:
					"Each content locale's website URL, keyed by locale code. Locales without their own use the default locale's",
				example: { en: "https://example.com/", fr: "https://example.fr/" },
			}),
		})
		.optional(),
	ai: z
		.object({
			agents: z.array(
				z.object({
					key: z.string(),
					name: z.string(),
					sidebar: z.boolean().meta({
						description: "Whether the agent is offered in the agent sidebar.",
					}),
				}),
			),
			enabled: z.boolean().meta({
				description: "Whether AI features are enabled in the Lucid CMS config",
				example: true,
			}),
			features: z
				.object({
					imageGeneration: z.boolean().meta({
						description: "Whether AI image generation is enabled",
						example: true,
					}),
					audioGeneration: z.boolean().meta({
						description: "Whether AI text to speech is enabled",
						example: true,
					}),
					altGeneration: z.boolean().meta({
						description: "Whether AI alt text generation is enabled",
						example: true,
					}),
					translation: z.boolean().meta({
						description: "Whether documents can be translated with AI",
						example: true,
					}),
					customGeneration: z.boolean().meta({
						description:
							"Whether plugins and custom code can generate text and data with AI",
						example: true,
					}),
					chatTitles: z.boolean().meta({
						description: "Whether agent chats are titled automatically",
						example: true,
					}),
					agents: z.boolean().meta({
						description: "Whether agents are enabled",
						example: true,
					}),
					mcp: z.boolean().meta({
						description: "Whether the MCP server is enabled",
						example: true,
					}),
				})
				.strict(),
			memory: z
				.object({
					personal: z.boolean().meta({
						description: "Whether people can keep personal agent memories",
						example: true,
					}),
					shared: z.boolean().meta({
						description: "Whether agents follow shared memories",
						example: true,
					}),
				})
				.strict(),
		})
		.strict()
		.optional(),
	email: z
		.object({
			simulated: z.boolean().meta({
				description: "Whether emails are simulated",
				example: false,
			}),
			templates: z.array(z.string()).meta({
				description: "The supported email templates",
				example: ["reset-password", "user-invite"],
			}),
			from: z
				.object({
					email: z.string().optional().meta({
						description: "The default from address",
						example: "admin@lucidcms.io",
					}),
					name: z.string().optional().meta({
						description: "The default from name",
						example: "Admin",
					}),
				})
				.nullable(),
		})
		.optional(),
	mcp: z
		.object({
			enabled: z.boolean().meta({
				description: "Whether the MCP endpoint is enabled",
				example: true,
			}),
			tools: z
				.array(
					z.object({
						name: z.string().meta({
							description: "The registered MCP tool name",
							example: "reports_content",
						}),
						description: z.string().meta({
							description: "What the tool does",
							example: "Summarise content activity for a date range.",
						}),
					}),
				)
				.meta({
					description: "Configured MCP tools that have not been disabled",
				}),
		})
		.optional(),
	agents: z
		.object({
			enabled: z.boolean().meta({
				description: "Whether agents are enabled",
				example: true,
			}),
			agents: z
				.array(
					z.object({
						key: z.string().meta({
							description: "The agent's key",
							example: "seo",
						}),
						name: z.string().meta({
							description: "The agent's name",
							example: "SEO Agent",
						}),
						description: z.string().meta({
							description: "What the agent is for",
							example: "Reviews page metadata.",
						}),
						sidebar: z.boolean().meta({
							description: "Whether the agent is offered beside admin pages",
							example: true,
						}),
						tools: z.array(
							z.object({
								name: z.string().meta({
									description: "The tool name",
									example: "documents_get",
								}),
								title: z.string().meta({
									description: "The tool's title",
									example: "Read document",
								}),
							}),
						),
						routines: z.array(
							z.object({
								key: z.string().meta({
									description: "The routine's key",
									example: "weekly-audit",
								}),
								name: z.string().meta({
									description: "The routine's name",
									example: "Weekly SEO audit",
								}),
							}),
						),
					}),
				)
				.meta({ description: "The enabled agents defined in code" }),
		})
		.optional(),
	media: z
		.object({
			enabled: z.boolean().meta({
				description:
					"Whether media is supported, based on whether a media storage adapter is configured",
				example: true,
			}),
			storage: z.object({
				total: z.number().nullable().meta({
					description: "The total available storage",
					example: 1024,
				}),
				remaining: z.number().nullable().meta({
					description: "The remaining storage left",
					example: 136,
				}),
				used: z.number().nullable().meta({
					description: "The total storage used so far",
					example: 888,
				}),
			}),
			processed: z.object({
				stored: z.boolean().meta({
					description:
						"Whether or not processed images are stored in you configured storage solution or not",
					example: true,
				}),
				imageLimit: z.number().meta({
					description:
						"The number of processed images that can be stored. Once meta future images are generated on request",
					example: 10,
				}),
				total: z.number().nullable().meta({
					description: "How many processed images exist",
					example: 100,
				}),
			}),
		})
		.optional(),
	system: z
		.object({
			runtime: z.string().nullable().meta({
				description: "The runtime adapter key",
				example: "node",
			}),
			database: z.string().meta({
				description: "The database adapter key",
				example: "sqlite",
			}),
			kv: z.string().meta({
				description: "The KV adapter key",
				example: "memory",
			}),
			queue: z.string().meta({
				description: "The queue adapter key",
				example: "worker",
			}),
			mediaStorage: z.array(z.string()).meta({
				description: "The media storage adapter keys",
				example: ["file-system"],
			}),
			email: z.string().meta({
				description: "The email adapter key",
				example: "smtp",
			}),
			mediaDelivery: z.string().meta({
				description: "The media delivery adapter key",
				example: "custom",
			}),
			captcha: z.string().nullable().meta({
				description: "The captcha adapter key, or null when none is configured",
				example: "cloudflare-turnstile",
			}),
			cdn: z.string().nullable().meta({
				description:
					"The CDN adapter key, or null when there is no CDN in front of Lucid",
				example: "bunny-cdn",
			}),
		})
		.optional(),
});

export const controllerSchemas = {
	getSettings: {
		body: undefined,
		query: {
			string: z
				.object({
					include: queryString.schema.include(
						"email,media,system,ai,mcp,agents,site",
					),
				})
				.meta(queryString.meta),
			formatted: z.object({
				include: z
					.array(
						z.enum(["email", "media", "system", "ai", "mcp", "agents", "site"]),
					)
					.optional(),
			}),
		},
		params: undefined,
		response: settingsResponseSchema,
	} satisfies ControllerSchema,
	clearKV: {
		body: undefined,
		query: {
			string: undefined,
			formatted: undefined,
		},
		params: undefined,
		response: undefined,
	} satisfies ControllerSchema,
};
