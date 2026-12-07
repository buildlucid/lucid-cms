import { defineTool, copy } from "@lucidcms/core";
import z from "zod";

const noteData = z.object({
	title: z.string().trim().min(1).max(100),
	body: z.string().trim().min(1).max(1000),
});

export type NoteData = z.infer<typeof noteData>;

export const reviewNoteTool = defineTool({
	key: "playground_review_note",
	label: "Review note",
	description:
		"Ask the person to edit a note in the composer, then display the submitted note as a simulated save.",
	input: z.object({ title: z.string().max(100), body: z.string().max(1000) }),
	output: z.object({ saved: z.boolean(), title: z.string(), body: z.string() }),
	agent: {
		permissions: [],
		requiresConfirmation: true,
		interaction: {
			key: "playground-note-editor",
			version: 1,
			data: z.object({ title: z.string(), body: z.string() }),
			response: () => noteData,
			prepare: async ({ input }) => ({
				interaction: {
					title: copy("admin:playground.note-editor.title"),
					placement: "composer",
					data: input,
				},
			}),
		},
	},
	handler: async ({ response }) => ({
		output: { saved: true, ...response },
		summary: `Saved "${response.title}"`,
		widgets: [{ key: "playground-note", version: 1, data: response }],
	}),
});
