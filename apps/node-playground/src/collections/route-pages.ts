import { copy, defineCollection, field } from "@lucidcms/core";
import z from "zod";

const RoutePageCollection = defineCollection({
	key: "route-page",
	mode: "multiple",
	details: {
		labels: {
			singular: copy("admin:collections.route-page.singularName"),
			plural: copy("admin:collections.route-page.name"),
		},
		description: copy("admin:collections.route-page.summary"),
	},
	group: { key: "content" },
	localized: true,
	fields: [
		field.text("title", {
			details: {
				label: copy("admin:collections.route-page.fields.title.label"),
			},
			validation: {
				required: true,
				schema: z.string().min(2),
			},
			showInList: true,
			useAsLabel: true,
		}),
	],
});

export default RoutePageCollection;
