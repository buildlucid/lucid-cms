import { defineCollection, field } from "@lucidcms/core";
import z from "zod";
import ContentBrick from "../bricks/content.js";
import SeoBrick from "../bricks/seo.js";

const PageCollection = defineCollection({
	key: "page",
	mode: "multiple",
	details: {
		labels: {
			singular: "Page",
			plural: "Pages",
		},
	},
	bricks: {
		fixed: [SeoBrick],
		builder: [ContentBrick],
	},
	localized: true,
	autoSave: true,
	revisions: true,
	preview: true,
	publishing: {
		environments: [
			{
				key: "production",
				label: "Production",
			},
		],
		review: {
			publish: ["production"],
			selfApproval: true,
		},
	},
	fields: [
		field.text("title", {
			details: {
				label: "Title",
			},
			validation: {
				required: true,
				schema: z.string().min(2).max(96),
			},
			showInList: true,
		}),
		field.textarea("summary", {
			details: {
				label: "Summary",
			},
		}),
	],
});

export default PageCollection;
