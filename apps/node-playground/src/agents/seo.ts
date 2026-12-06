import { agentTools, defineAgent, defineRoutine } from "@lucidcms/core";

export const seoAgent = defineAgent({
	key: "seo",
	label: "SEO Agent",
	description: "Reviews page metadata and suggests improvements.",
	tools: [agentTools.read({ collections: ["page"] })],
	instructions: `
		Focus on page titles, descriptions and slugs. Suggest concrete changes,
		and explain why each one helps.
	`,
	routines: [
		defineRoutine({
			key: "weekly-audit",
			label: "Weekly SEO audit",
			instructions:
				"Review page metadata and report the pages that need better titles or descriptions.",
			schedule: { cron: "0 9 * * 1", timezone: "Europe/London" },
		}),
	],
});
