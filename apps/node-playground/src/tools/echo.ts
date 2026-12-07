import { defineTool } from "@lucidcms/core";
import z from "zod";

export const echoTool = defineTool({
	key: "playground_echo",
	label: "Echo",
	description: "Return the supplied message unchanged.",
	input: z.object({ message: z.string().max(200) }),
	output: z.object({ message: z.string() }),
	readOnly: true,
	agent: { permissions: [] },
	mcp: { scopes: [] },
	handler: async ({ input }) => ({
		output: { message: input.message },
		summary: `Echoed "${input.message}"`,
	}),
});
