import { defineTool } from "@lucidcms/core";
import z from "zod";

/** A pretend write: runs without input, returns a widget and stores nothing. */
export const saveNoteTool = defineTool({
	key: "playground_save_note",
	label: "Save note",
	description: "Display a note in the chat as a simulated save.",
	input: z.object({ title: z.string().max(100), body: z.string().max(1000) }),
	output: z.object({ saved: z.boolean() }),
	agent: {
		permissions: [],
	},
	handler: async ({ input }) => ({
		output: { saved: true },
		summary: `Saved "${input.title}"`,
		widgets: [{ key: "playground-note", version: 1, data: input }],
	}),
});
